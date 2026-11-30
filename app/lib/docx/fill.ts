// DOCX 채우기 (ADR 003 4장): word/document.xml의 해당 셀·문단만 고친다. 브라우저 안에서만 실행.
import JSZip from 'jszip';
import { CHECK_MARK, fillCheckBox, fillDatePattern, fitFontHeight, formatDateDefault, insertAfterLabel, replaceDatePattern, valueToText } from '../text-fill';
import type { FormField } from '../types';
import type { FillImage } from '../hwpx/fill';
import { kid, kids, parseXml, serializeXml } from '../hwpx/xml';
import { DOC_PATH, loadDocxBody, paragraphRuns, runText, walkDocx } from './model';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types';
const EMU_PER_PX = 9525;
const EMU_PER_DXA = 635;
const CELL_MARGIN_DXA = 216; // 기본 셀 여백 좌우 합 (0.075인치 × 2)
const MIN_IMG_H_EMU = 360000; // 1cm

function w(doc: Document, name: string): Element {
  return doc.createElementNS(W_NS, `w:${name}`);
}
function setW(el: Element, name: string, value: string) {
  el.setAttributeNS(W_NS, `w:${name}`, value);
}
function getW(el: Element | null, name: string): string | null {
  return el ? el.getAttribute(`w:${name}`) ?? el.getAttribute(name) : null;
}

/** 글자 묶음의 글자를 바꾼다. 줄바꿈은 <w:br/>, 탭·줄바꿈 등 기존 글자 요소는 지운다 */
function setRunText(r: Element, text: string) {
  const doc = r.ownerDocument!;
  for (const c of kids(r)) if (['w:t', 'w:tab', 'w:br', 'w:cr', 'w:noBreakHyphen'].includes(c.nodeName)) r.removeChild(c);
  text.split('\n').forEach((line, i) => {
    if (i > 0) r.appendChild(w(doc, 'br'));
    if (!line) return;
    const t = w(doc, 't');
    t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    t.appendChild(doc.createTextNode(line));
    r.appendChild(t);
  });
}

/** 문단 안 글자에 규칙을 적용한다 (글자 묶음 하나 안에서 되면 그것만, 아니면 합쳐서) */
function applyToParagraph(p: Element, fn: (s: string) => string | null): boolean {
  const runs = paragraphRuns(p).filter((r) => runText(r) !== '' || kid(r, 'w:t'));
  for (const r of runs) {
    const out = fn(runText(r));
    if (out !== null) {
      setRunText(r, out);
      return true;
    }
  }
  if (runs.length > 1) {
    const out = fn(runs.map(runText).join(''));
    if (out !== null) {
      setRunText(runs[0], out);
      for (const r of runs.slice(1)) setRunText(r, '');
      return true;
    }
  }
  return false;
}

function paragraphsOf(el: Element): Element[] {
  return el.nodeName === 'w:p' ? [el] : kids(el, 'w:p');
}

function applyToContainer(el: Element, fn: (s: string) => string | null): boolean {
  for (const p of paragraphsOf(el)) if (applyToParagraph(p, fn)) return true;
  return false;
}

class Styles {
  private defaultSz = 20; // 반 포인트 (10pt)
  private styleSz = new Map<string, number>();
  constructor(xml: Document | null) {
    if (!xml) return;
    const def = xml.getElementsByTagName('w:rPrDefault')[0];
    const sz = def ? def.getElementsByTagName('w:sz')[0] : undefined;
    if (sz) this.defaultSz = parseInt(getW(sz, 'val') || '20', 10) || 20;
    const styles = xml.getElementsByTagName('w:style');
    for (let i = 0; i < styles.length; i++) {
      const s = styles[i];
      const rPr = kid(s, 'w:rPr');
      const v = rPr ? kid(rPr, 'w:sz') : null;
      if (v) this.styleSz.set(getW(s, 'styleId') || '', parseInt(getW(v, 'val') || '', 10));
    }
  }
  /** 글자 크기 (반 포인트) */
  size(p: Element, rPr: Element | null): number {
    const own = rPr ? kid(rPr, 'w:sz') : null;
    if (own) return parseInt(getW(own, 'val') || '', 10) || this.defaultSz;
    const pPr = kid(p, 'w:pPr');
    const pStyle = pPr ? getW(kid(pPr, 'w:pStyle'), 'val') : null;
    return (pStyle && this.styleSz.get(pStyle)) || this.styleSz.get('Normal') || this.styleSz.get('a') || this.defaultSz;
  }
}

/** 셀의 첫 문단만 남기고 비운 뒤, 원래 글자 모양을 가진 빈 글자 묶음을 돌려준다 */
function clearCell(tc: Element): { p: Element; r: Element } | null {
  const ps = kids(tc, 'w:p');
  if (!ps.length) return null;
  const p = ps[0];
  for (const extra of ps.slice(1)) tc.removeChild(extra);
  const doc = tc.ownerDocument!;
  const runs = paragraphRuns(p);
  // 글자 모양: 첫 글자 묶음 → 문단 기호 모양
  const pPr = kid(p, 'w:pPr');
  const tmpl = (runs[0] && kid(runs[0], 'w:rPr')) || (pPr && kid(pPr, 'w:rPr'));
  for (const c of kids(p)) if (c.nodeName !== 'w:pPr') p.removeChild(c);
  const r = w(doc, 'r');
  if (tmpl) {
    const rPr = w(doc, 'rPr');
    for (const c of kids(tmpl)) rPr.appendChild(c.cloneNode(true));
    r.appendChild(rPr);
  }
  p.appendChild(r);
  return { p, r };
}

function cellWidthDxa(tc: Element, gridWidth: number): number {
  const tcPr = kid(tc, 'w:tcPr');
  const tcW = tcPr ? kid(tcPr, 'w:tcW') : null;
  const type = getW(tcW, 'type');
  const val = parseInt(getW(tcW, 'w') || '', 10);
  const dxa = type === 'dxa' && val > 0 ? val : gridWidth;
  return Math.max(400, dxa - CELL_MARGIN_DXA);
}

function setRunSize(r: Element, halfPt: number) {
  const doc = r.ownerDocument!;
  let rPr = kid(r, 'w:rPr');
  if (!rPr) {
    rPr = w(doc, 'rPr');
    r.insertBefore(rPr, r.firstChild);
  }
  for (const name of ['sz', 'szCs']) {
    let el = kid(rPr, `w:${name}`);
    if (!el) {
      el = w(doc, name);
      rPr.appendChild(el);
    }
    setW(el, 'val', String(halfPt));
  }
}

function setCellText(tc: Element, text: string, widthDxa: number, styles: Styles) {
  const c = clearCell(tc);
  if (!c) return;
  setRunText(c.r, text);
  // 칸에 맞추기 (D-32): 1/100pt 단위로 계산 (반 포인트 × 50, dxa × 5)
  const base = styles.size(c.p, kid(c.r, 'w:rPr')) * 50;
  const fit = fitFontHeight(text, widthDxa * 5, base);
  if (fit < base) setRunSize(c.r, Math.max(14, Math.round(fit / 50)));
}

function centerParagraph(p: Element) {
  const doc = p.ownerDocument!;
  let pPr = kid(p, 'w:pPr');
  if (!pPr) {
    pPr = w(doc, 'pPr');
    p.insertBefore(pPr, p.firstChild);
  }
  let jc = kid(pPr, 'w:jc');
  if (!jc) {
    jc = w(doc, 'jc');
    // pPr 안 순서: jc는 rPr 앞에 둔다
    const rPr = kid(pPr, 'w:rPr');
    pPr.insertBefore(jc, rPr);
  }
  setW(jc, 'val', 'center');
}

let drawingSeq = 0;
function drawingXml(relId: string, cx: number, cy: number): string {
  drawingSeq += 1;
  const id = 9000 + drawingSeq;
  return (
    `<w:drawing xmlns:w="${W_NS}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${id}" name="그림 ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic>` +
    `<pic:nvPicPr><pic:cNvPr id="${id}" name="pff${id}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>`
  );
}

export async function fillDocx(
  buf: ArrayBuffer | Uint8Array,
  fields: FormField[],
  getImage: (imageId: string) => Promise<FillImage | null>,
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(buf);
  const { xml, body } = await loadDocxBody(zip);
  const { doc, index } = walkDocx(body);
  const stylesFile = zip.file('word/styles.xml');
  const styles = new Styles(stylesFile ? parseXml(await stylesFile.async('string')) : null);
  const relsPath = 'word/_rels/document.xml.rels';
  const rels = zip.file(relsPath) ? parseXml(await zip.file(relsPath)!.async('string')) : null;
  const ctPath = '[Content_Types].xml';
  const ct = zip.file(ctPath) ? parseXml(await zip.file(ctPath)!.async('string')) : null;
  let imgCount = 0;

  const ensureContentType = (ext: string, type: string) => {
    if (!ct) return;
    const defs = ct.getElementsByTagName('Default');
    for (let i = 0; i < defs.length; i++) if ((defs[i].getAttribute('Extension') || '').toLowerCase() === ext) return;
    const d = ct.createElementNS(CT_NS, 'Default');
    d.setAttribute('Extension', ext);
    d.setAttribute('ContentType', type);
    ct.documentElement.insertBefore(d, ct.documentElement.firstChild);
  };

  for (const f of fields) {
    if (f.excluded || !f.value) continue;
    const el = index.cells.get(f.target.id) || index.paragraphs.get(f.target.id);
    if (!el) continue;
    const isCell = el.nodeName === 'w:tc';
    const cellModel = doc.cells[f.target.id];
    const widthDxa = isCell ? cellWidthDxa(el, (cellModel?.width || 0) / 5) : 0;
    const v = f.value;

    if (f.valueType === 'image') {
      if (!v.imageId || !isCell || !rels) continue;
      if (/[가-힣A-Za-z0-9]/.test(cellModel?.text || '')) continue; // 글자 있는 셀은 지우지 않는다
      const img = await getImage(v.imageId);
      if (!img) continue;
      imgCount += 1;
      const name = `pffimg${imgCount}.${img.ext}`;
      zip.file(`word/media/${name}`, img.bytes);
      ensureContentType(img.ext === 'png' ? 'png' : 'jpg', img.ext === 'png' ? 'image/png' : 'image/jpeg');
      const relId = `rIdPff${imgCount}`;
      const rel = rels.createElementNS(REL_NS, 'Relationship');
      rel.setAttribute('Id', relId);
      rel.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image');
      rel.setAttribute('Target', `media/${name}`);
      rels.documentElement.appendChild(rel);
      // 비율 유지, 줄이기만 (D-32)
      const boxW = widthDxa * EMU_PER_DXA;
      const boxH = Math.max(((cellModel?.height || 0) / 5) * EMU_PER_DXA, MIN_IMG_H_EMU);
      const iw = img.width * EMU_PER_PX;
      const ih = img.height * EMU_PER_PX;
      const s = Math.min(boxW / iw, boxH / ih, 1);
      const c = clearCell(el);
      if (!c) continue;
      c.r.appendChild(xml.importNode(parseXml(drawingXml(relId, Math.round(iw * s), Math.round(ih * s))).documentElement, true));
      centerParagraph(c.p);
      continue;
    }

    if (f.valueType === 'check') {
      if (!v.checked) continue;
      const label = f.target.labelText;
      if (applyToContainer(el, (s) => fillCheckBox(s, label))) continue;
      if (f.target.kind === 'cell' && isCell) setCellText(el, CHECK_MARK, widthDxa, styles);
      else applyToContainer(el, (s) => insertAfterLabel(s, label || '', CHECK_MARK));
      continue;
    }

    const text = valueToText(f.valueType, v);
    if (!text) continue;
    if (f.target.kind === 'date-pattern') {
      const ok = applyToContainer(el, (s) => (v.date ? fillDatePattern(s, v.date) : replaceDatePattern(s, text)));
      if (!ok && isCell) setCellText(el, v.date ? formatDateDefault(v.date) : text, widthDxa, styles);
    } else if (f.target.kind === 'cell') {
      if (isCell) setCellText(el, text, widthDxa, styles);
    } else {
      applyToContainer(el, (s) => insertAfterLabel(s, f.target.labelText || '', text));
    }
  }

  zip.file(DOC_PATH, serializeXml(xml));
  if (rels) zip.file(relsPath, serializeXml(rels));
  if (ct) zip.file(ctPath, serializeXml(ct));
  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
