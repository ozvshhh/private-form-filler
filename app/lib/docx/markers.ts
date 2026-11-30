// DOCX의 PDF로 받기용 위치 표시 (ADR 003 4장, D-22).
// 빈 DOCX 복사본의 칸 자리에 흰색·1pt 글자 "PFF{n}Q"를 넣는다. 사용자 값은 넣지 않으므로 여전히 빈 양식이다.
import JSZip from 'jszip';
import { findLabel, locateAfterLabel, locateDate } from '../text-fill';
import type { FormField } from '../types';
import { kid, kids, parseXml, serializeXml } from '../hwpx/xml';
import { DOC_PATH, loadDocxBody, paragraphRuns, runText, walkDocx } from './model';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const MIN_IMAGE_ROW_DXA = 1134; // 이미지 칸은 2cm 이상 높이로 (PDF에 그림 자리를 만든다)

export type MarkRole = 'start' | 'end' | 'box';

export interface MarkInfo {
  fieldId: string;
  role: MarkRole;
  /** 그 자리 글자 크기 (pt) */
  fontSize: number;
  align: 'left' | 'center' | 'right';
  /** 셀 칸일 때 셀 안쪽 너비·높이 (pt) */
  cellWidth?: number;
  cellHeight?: number;
}

export const markerText = (n: number) => `PFF${n}Q`;
export const MARKER_RE = /PFF(\d+)Q/g;

function getW(el: Element | null, name: string): string | null {
  return el ? el.getAttribute(`w:${name}`) ?? el.getAttribute(name) : null;
}

function w(doc: Document, name: string): Element {
  return doc.createElementNS(W_NS, `w:${name}`);
}

function markerRun(doc: Document, n: number, halfPt = 2): Element {
  const r = w(doc, 'r');
  const rPr = w(doc, 'rPr');
  const color = w(doc, 'color');
  color.setAttributeNS(W_NS, 'w:val', 'FFFFFF');
  const sz = w(doc, 'sz');
  sz.setAttributeNS(W_NS, 'w:val', String(halfPt));
  const szCs = w(doc, 'szCs');
  szCs.setAttributeNS(W_NS, 'w:val', String(halfPt));
  rPr.appendChild(color);
  rPr.appendChild(sz);
  rPr.appendChild(szCs);
  r.appendChild(rPr);
  const t = w(doc, 't');
  t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
  t.appendChild(doc.createTextNode(markerText(n)));
  r.appendChild(t);
  return r;
}

function plainRun(doc: Document, tmpl: Element, text: string): Element {
  const r = w(doc, 'r');
  const rPr = kid(tmpl, 'w:rPr');
  if (rPr) r.appendChild(rPr.cloneNode(true));
  text.split('\n').forEach((line, i) => {
    if (i > 0) r.appendChild(w(doc, 'br'));
    if (!line) return;
    const t = w(doc, 't');
    t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    t.appendChild(doc.createTextNode(line));
    r.appendChild(t);
  });
  return r;
}

/** 문단에서 index 위치(글자 기준)에 표시를 끼워 넣는다. 글자 묶음을 나눈다 */
function insertAt(p: Element, at: number, n: number, halfPt = 2): boolean {
  const doc = p.ownerDocument!;
  let pos = 0;
  for (const r of paragraphRuns(p)) {
    const text = runText(r);
    if (at <= pos + text.length && (text.length > 0 || at === pos)) {
      const k = at - pos;
      const parent = r.parentNode!;
      const before = plainRun(doc, r, text.slice(0, k));
      const after = plainRun(doc, r, text.slice(k));
      parent.insertBefore(before, r);
      parent.insertBefore(markerRun(doc, n, halfPt), r);
      parent.insertBefore(after, r);
      parent.removeChild(r);
      return true;
    }
    pos += text.length;
  }
  // 글자가 없는 문단: 끝에 붙인다
  p.appendChild(markerRun(doc, n, halfPt));
  return true;
}

function paragraphText(p: Element) {
  return paragraphRuns(p).map(runText).join('');
}

function alignOf(p: Element): MarkInfo['align'] {
  const pPr = kid(p, 'w:pPr');
  const jc = getW(pPr ? kid(pPr, 'w:jc') : null, 'val');
  if (jc === 'center') return 'center';
  if (jc === 'right' || jc === 'end') return 'right';
  return 'left';
}

function fontSizeOf(p: Element, defaultHalfPt: number): number {
  const runs = paragraphRuns(p);
  for (const r of [...runs, kid(p, 'w:pPr')]) {
    if (!r) continue;
    const rPr = kid(r, 'w:rPr');
    const sz = rPr ? kid(rPr, 'w:sz') : null;
    const v = parseInt(getW(sz, 'val') || '', 10);
    if (v > 2) return v / 2;
  }
  return defaultHalfPt / 2;
}

/** 표시를 넣은 빈 DOCX와, 표시 번호 → 칸 정보 */
export async function makeMarkedDocx(buf: ArrayBuffer, fields: FormField[]): Promise<{ bytes: Uint8Array; marks: Record<number, MarkInfo> }> {
  const zip = await JSZip.loadAsync(buf);
  const { xml, body } = await loadDocxBody(zip);
  const { doc, index } = walkDocx(body);
  let defaultHalfPt = 20;
  const styles = zip.file('word/styles.xml');
  if (styles) {
    const sx = parseXml(await styles.async('string'));
    const def = sx.getElementsByTagName('w:rPrDefault')[0];
    const sz = def?.getElementsByTagName('w:sz')[0];
    if (sz) defaultHalfPt = parseInt(getW(sz, 'val') || '20', 10) || 20;
  }
  const marks: Record<number, MarkInfo> = {};
  let n = 0;

  for (const f of fields) {
    if (f.excluded) continue;
    const el = index.cells.get(f.target.id) || index.paragraphs.get(f.target.id);
    if (!el) continue;
    const isCell = el.nodeName === 'w:tc';
    const paragraphs = isCell ? kids(el, 'w:p') : [el];
    if (!paragraphs.length) continue;
    const cell = doc.cells[f.target.id];

    // 빈 셀은 표시 글자가 줄 높이를 정하므로 원래 글자 크기로 넣는다 (흰색이라 보이지 않는다)
    const put = (p: Element, at: number, role: MarkRole, fullSize = false) => {
      n += 1;
      const size = fontSizeOf(p, defaultHalfPt);
      insertAt(p, at, n, fullSize ? Math.round(size * 2) : 2);
      marks[n] = {
        fieldId: f.id,
        role,
        fontSize: size,
        align: alignOf(p),
        cellWidth: cell ? Math.max(20, cell.width / 100 - 10.8) : undefined,
        cellHeight: cell ? cell.height / 100 : undefined,
      };
    };

    if (f.target.kind === 'cell') {
      const p = paragraphs[0];
      // □가 있는 체크 칸은 □ 앞에
      if (f.valueType === 'check') {
        const t = paragraphs.map(paragraphText);
        const i = t.findIndex((s) => s.includes('□'));
        if (i >= 0) {
          const from = f.target.labelText ? findLabel(t[i], f.target.labelText)?.[1] ?? 0 : 0;
          const at = t[i].indexOf('□', from) >= 0 ? t[i].indexOf('□', from) : t[i].indexOf('□');
          put(paragraphs[i], at, 'box');
          continue;
        }
      }
      if (f.valueType === 'image' && isCell) {
        // 그림 자리를 만들려고 행 높이를 늘린다 (빈 양식 복사본에서만)
        const tr = el.parentNode as Element;
        let trPr = kid(tr, 'w:trPr');
        if (!trPr) {
          trPr = w(xml, 'trPr');
          tr.insertBefore(trPr, tr.firstChild);
        }
        let h = kid(trPr, 'w:trHeight');
        if (!h) {
          h = w(xml, 'trHeight');
          trPr.appendChild(h);
        }
        const cur = parseInt(getW(h, 'val') || '0', 10);
        if (cur < MIN_IMAGE_ROW_DXA) {
          h.setAttributeNS(W_NS, 'w:val', String(MIN_IMAGE_ROW_DXA));
          h.setAttributeNS(W_NS, 'w:hRule', 'atLeast');
          if (cell) cell.height = Math.max(cell.height, MIN_IMAGE_ROW_DXA * 5);
        }
      }
      put(p, 0, 'start', !paragraphText(p).trim());
      continue;
    }

    // 라벨 뒤·날짜 자리: 들어맞는 첫 문단
    for (const p of paragraphs) {
      const text = paragraphText(p);
      if (f.target.kind === 'date-pattern') {
        const r = locateDate(text);
        if (!r) continue;
        put(p, r[1], 'end'); // 뒤에서부터 넣어야 앞 위치가 안 밀린다
        put(p, r[0], 'start');
        break;
      }
      const label = f.target.labelText || '';
      if (f.valueType === 'check' && text.includes('□')) {
        const from = findLabel(text, label)?.[1] ?? 0;
        const at = text.indexOf('□', from);
        if (at >= 0) {
          put(p, at, 'box');
          break;
        }
      }
      const loc = locateAfterLabel(text, label);
      if (!loc) continue;
      put(p, loc[0], 'start');
      break;
    }
  }

  zip.file(DOC_PATH, serializeXml(xml));
  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return { bytes, marks };
}
