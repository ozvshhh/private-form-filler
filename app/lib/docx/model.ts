// DOCX(word/document.xml)를 HWPX와 같은 문서 모델(ParsedDoc)로 읽는다.
// 셀 ID는 t{표}-r{행}-c{격자 열}. 읽기와 채우기가 같은 함수를 써서 ID가 항상 같다.
import JSZip from 'jszip';
import type { DocCell, DocParagraph, DocTable, ParsedDoc } from '../types';
import type { XmlIndex } from '../hwpx/model';
import { intAttr, kid, kids, parseXml } from '../hwpx/xml';

export const DOC_PATH = 'word/document.xml';
/** dxa(1/20pt) → 문서 모델 단위(1/100pt) */
const DXA = 5;

function wAttr(el: Element | null, name: string): string | null {
  if (!el) return null;
  return el.getAttribute(`w:${name}`) ?? el.getAttribute(name);
}
function wInt(el: Element | null, name: string, def = 0): number {
  const v = parseInt(wAttr(el, name) || '', 10);
  return Number.isFinite(v) ? v : def;
}

/** 문단 안에서 글자 묶음(w:r)을 찾을 때 들어가 볼 감싸개 */
const RUN_CONTAINERS = new Set(['w:hyperlink', 'w:ins', 'w:smartTag', 'w:sdt', 'w:sdtContent', 'w:fldSimple', 'w:customXml']);

/** 문단의 글자 묶음 (감싸개 안까지) */
export function paragraphRuns(p: Element): Element[] {
  const out: Element[] = [];
  const walk = (el: Element) => {
    for (const c of kids(el)) {
      if (c.nodeName === 'w:r') out.push(c);
      else if (RUN_CONTAINERS.has(c.nodeName)) walk(c);
    }
  };
  walk(p);
  return out;
}

/** 글자 묶음 안 글자 (탭은 공백, 줄바꿈은 \n) */
export function runText(r: Element): string {
  let s = '';
  for (const c of kids(r)) {
    if (c.nodeName === 'w:t') s += c.textContent || '';
    else if (c.nodeName === 'w:tab') s += ' ';
    else if (c.nodeName === 'w:br' || c.nodeName === 'w:cr') s += '\n';
    else if (c.nodeName === 'w:noBreakHyphen') s += '-';
  }
  return s;
}

/** body·셀 안의 블록(문단·표). sdt 감싸개는 펼친다 */
function blocks(el: Element): Element[] {
  const out: Element[] = [];
  for (const c of kids(el)) {
    if (c.nodeName === 'w:p' || c.nodeName === 'w:tbl') out.push(c);
    else if (c.nodeName === 'w:sdt') {
      const content = kid(c, 'w:sdtContent');
      if (content) out.push(...blocks(content));
    } else if (c.nodeName === 'w:customXml') out.push(...blocks(c));
  }
  return out;
}

export function walkDocx(body: Element): { doc: ParsedDoc; index: XmlIndex } {
  let pCount = 0;
  let tCount = 0;
  const doc: ParsedDoc = { sections: [[]], cells: {}, paragraphs: {}, tables: {} };
  const index: XmlIndex = { cells: new Map(), paragraphs: new Map() };

  const readParagraph = (p: Element, inCell: boolean): DocParagraph => {
    const para: DocParagraph = { id: `p${pCount++}`, inCell, items: [], text: '' };
    index.paragraphs.set(para.id, p);
    doc.paragraphs[para.id] = para;
    for (const r of paragraphRuns(p)) {
      const s = runText(r);
      if (s) {
        const last = para.items[para.items.length - 1];
        if (last && last.t === 'text') last.text += s;
        else para.items.push({ t: 'text', text: s });
        para.text += s;
      }
      if (kid(r, 'w:drawing') || kid(r, 'w:pict')) para.items.push({ t: 'pic' });
    }
    return para;
  };

  /** 문단·표를 문단 목록으로. 표는 앞 문단(없으면 빈 문단)에 붙인다 */
  const readBlocks = (el: Element, inCell: boolean): DocParagraph[] => {
    const out: DocParagraph[] = [];
    for (const b of blocks(el)) {
      if (b.nodeName === 'w:p') out.push(readParagraph(b, inCell));
      else {
        const table = readTable(b);
        // 표를 담을 가상 문단 (HWPX에서 표가 문단 안에 있는 것과 맞춘다)
        const holder: DocParagraph = { id: `p${pCount++}`, inCell, items: [{ t: 'table', table }], text: '' };
        doc.paragraphs[holder.id] = holder;
        out.push(holder);
      }
    }
    return out;
  };

  const readTable = (tbl: Element): DocTable => {
    const gridCols = kids(kid(tbl, 'w:tblGrid') || tbl, 'w:gridCol').map((g) => wInt(g, 'w', 0));
    const table: DocTable = {
      id: `t${tCount++}`,
      rowCnt: 0,
      colCnt: gridCols.length,
      width: gridCols.reduce((a, b) => a + b, 0) * DXA,
      cells: [],
    };
    doc.tables[table.id] = table;
    // 세로 병합: 열 → 시작 셀
    const vOpen = new Map<number, DocCell>();
    const rows = kids(tbl, 'w:tr');
    table.rowCnt = rows.length;
    rows.forEach((tr, row) => {
      const trPr = kid(tr, 'w:trPr');
      const height = wInt(trPr ? kid(trPr, 'w:trHeight') : null, 'val', 0) * DXA;
      let col = wInt(trPr ? kid(trPr, 'w:gridBefore') : null, 'val', 0);
      for (const tc of kids(tr, 'w:tc')) {
        const tcPr = kid(tc, 'w:tcPr');
        const span = Math.max(1, wInt(tcPr ? kid(tcPr, 'w:gridSpan') : null, 'val', 1));
        const vMerge = tcPr ? kid(tcPr, 'w:vMerge') : null;
        const vVal = wAttr(vMerge, 'val');
        if (vMerge && vVal !== 'restart') {
          // 위 셀에 이어진 칸
          const top = vOpen.get(col);
          if (top) {
            top.rowSpan = row - top.row + 1;
            top.height += height;
          }
          col += span;
          continue;
        }
        const width = (gridCols.slice(col, col + span).reduce((a, b) => a + b, 0) || wInt(tcPr ? kid(tcPr, 'w:tcW') : null, 'w', 0)) * DXA;
        const cell: DocCell = { id: `${table.id}-r${row}-c${col}`, row, col, rowSpan: 1, colSpan: span, width, height, paragraphs: [], text: '' };
        index.cells.set(cell.id, tc);
        doc.cells[cell.id] = cell;
        cell.paragraphs = readBlocks(tc, true);
        cell.text = cell.paragraphs.map((p) => p.text).join('\n').replace(/\n+$/, '');
        table.cells.push(cell);
        if (vMerge) vOpen.set(col, cell);
        else vOpen.delete(col);
        col += span;
      }
    });
    return table;
  };

  doc.sections[0] = readBlocks(body, false);
  return { doc, index };
}

export async function loadDocxBody(zip: JSZip): Promise<{ xml: Document; body: Element }> {
  const f = zip.file(DOC_PATH);
  if (!f) throw new Error('DOCX 본문을 찾지 못했어요.');
  const xml = parseXml(await f.async('string'));
  if (xml.getElementsByTagName('parsererror').length) throw new Error('DOCX XML을 읽지 못했어요.');
  const body = xml.getElementsByTagName('w:body')[0];
  if (!body) throw new Error('DOCX 본문을 찾지 못했어요.');
  return { xml, body };
}

export async function parseDocx(buf: ArrayBuffer | Uint8Array): Promise<ParsedDoc> {
  const zip = await JSZip.loadAsync(buf);
  const { body } = await loadDocxBody(zip);
  return walkDocx(body).doc;
}

export { intAttr };
