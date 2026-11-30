// DOCX의 PDF로 받기 (ADR 003 4장): 서버가 바꾼 빈 양식 PDF에서 위치 표시를 찾고, 브라우저에서 값을 그린다.
// 값이 든 PDF는 서버로 보내지 않는다.
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { MARKER_RE, type MarkInfo } from '../docx/markers';
import type { FillImage } from '../hwpx/fill';
import { valueToText } from '../text-fill';
import type { FormField } from '../types';

export interface MarkPos {
  page: number; // 0부터
  x: number;
  y: number; // 기준선 (PDF 좌표, 아래가 0)
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
}
interface PdfJsLike {
  getDocument(src: { data: Uint8Array }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: unknown[] }> }> }> };
}

/** pdf.js로 위치 표시 글자의 좌표를 찾는다 */
export async function locateMarks(pdfjs: PdfJsLike, pdf: Uint8Array): Promise<Record<number, MarkPos>> {
  const doc = await pdfjs.getDocument({ data: pdf.slice() }).promise;
  const out: Record<number, MarkPos> = {};
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    for (const raw of content.items) {
      const it = raw as TextItemLike;
      if (!it.str || !it.str.includes('PFF')) continue;
      for (const m of it.str.matchAll(MARKER_RE)) {
        const k = parseInt(m[1], 10);
        const frac = it.str.length ? (m.index ?? 0) / it.str.length : 0;
        out[k] = { page: i - 1, x: it.transform[4] + it.width * frac, y: it.transform[5] };
      }
    }
  }
  return out;
}

const MIN_PT = 7;

function fitSize(font: PDFFont, text: string, size: number, width?: number): number {
  if (!width) return size;
  let s = size;
  const widest = () => Math.max(...text.split('\n').map((l) => font.widthOfTextAtSize(l, s)));
  while (s > MIN_PT && widest() > width) s -= 0.5;
  return Math.max(MIN_PT, s);
}

/** 7pt로도 넘치면 줄바꿈 (D-32) */
function wrap(font: PDFFont, text: string, size: number, width?: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    if (!width || font.widthOfTextAtSize(para, size) <= width) {
      lines.push(para);
      continue;
    }
    let cur = '';
    for (const ch of para) {
      if (font.widthOfTextAtSize(cur + ch, size) > width && cur) {
        lines.push(cur);
        cur = ch;
      } else cur += ch;
    }
    lines.push(cur);
  }
  return lines;
}

/** 글꼴에 없는 글자는 빼고 그린다 */
function safe(font: PDFFont, text: string): string {
  const set = new Set(font.getCharacterSet());
  return [...text].filter((c) => c === '\n' || set.has(c.codePointAt(0)!)).join('');
}

function drawCheck(page: PDFPage, x: number, y: number, size: number) {
  const s = size;
  const color = rgb(0, 0, 0);
  page.drawLine({ start: { x: x, y: y + s * 0.35 }, end: { x: x + s * 0.3, y: y + s * 0.05 }, thickness: s * 0.1, color });
  page.drawLine({ start: { x: x + s * 0.3, y: y + s * 0.05 }, end: { x: x + s * 0.8, y: y + s * 0.75 }, thickness: s * 0.1, color });
}

export async function fillDocxPdf(
  pdfBytes: ArrayBuffer | Uint8Array,
  marks: Record<number, MarkInfo>,
  positions: Record<number, MarkPos>,
  fields: FormField[],
  getImage: (id: string) => Promise<FillImage | null>,
  fontBytes: ArrayBuffer | Uint8Array,
  dateHasYmd: (f: FormField) => boolean,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(pdfBytes);
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: false });
  const pages = pdf.getPages();
  const byField = new Map<string, { info: MarkInfo; pos: MarkPos }[]>();
  for (const [k, info] of Object.entries(marks)) {
    const pos = positions[Number(k)];
    if (!pos) continue;
    byField.set(info.fieldId, [...(byField.get(info.fieldId) || []), { info, pos }]);
  }
  const black = rgb(0, 0, 0);

  for (const f of fields) {
    if (f.excluded || !f.value) continue;
    const ms = byField.get(f.id);
    if (!ms?.length) continue;
    const start = ms.find((m) => m.info.role === 'start' || m.info.role === 'box')!;
    if (!start) continue;
    const { info, pos } = start;
    const page = pages[pos.page];
    if (!page) continue;
    const fs = info.fontSize;
    const v = f.value;

    if (f.valueType === 'image') {
      if (!v.imageId) continue;
      const img = await getImage(v.imageId);
      if (!img) continue;
      const emb = img.ext === 'png' ? await pdf.embedPng(img.bytes) : await pdf.embedJpg(img.bytes);
      const cw = info.cellWidth || 120;
      const ch = Math.max((info.cellHeight || 0) - 8, 28);
      const s = Math.min(cw / img.width, ch / img.height, 0.75); // px → pt (96dpi = 0.75), 키우지 않는다
      const w = img.width * s;
      const h = img.height * s;
      const left = info.align === 'center' ? pos.x - cw / 2 : pos.x;
      const top = pos.y + fs * 0.9;
      page.drawImage(emb, { x: left + (cw - w) / 2, y: top - h, width: w, height: h });
      continue;
    }

    if (f.valueType === 'check') {
      if (!v.checked) continue;
      if (info.role === 'box') {
        // □ 안을 채운다
        page.drawRectangle({ x: pos.x + fs * 0.52, y: pos.y + fs * 0.06, width: fs * 0.5, height: fs * 0.5, color: black });
      } else {
        const x = info.align === 'center' ? pos.x - fs * 0.4 : pos.x + fs * 0.2;
        drawCheck(page, x, pos.y, fs);
      }
      continue;
    }

    let text = valueToText(f.valueType, v);
    if (f.valueType === 'date' && v.date && dateHasYmd(f)) {
      const [y, m, d] = v.date.split('-').map((x) => String(parseInt(x, 10)));
      text = `${y}년 ${m}월 ${d}일`;
    }
    text = safe(font, text);
    if (!text.trim()) continue;

    const end = ms.find((m) => m.info.role === 'end');
    if (f.target.kind === 'date-pattern' && end && end.pos.page === pos.page) {
      // 빈칸 날짜 자리를 흰색으로 덮고 그 가운데에 쓴다
      const x0 = pos.x;
      const x1 = Math.max(end.pos.x, x0 + 1);
      page.drawRectangle({ x: x0, y: pos.y - fs * 0.3, width: x1 - x0, height: fs * 1.3, color: rgb(1, 1, 1) });
      const tw = font.widthOfTextAtSize(text, fs);
      page.drawText(text, { x: (x0 + x1) / 2 - tw / 2, y: pos.y, size: fs, font, color: black });
      continue;
    }

    const isCell = f.target.kind === 'cell';
    const width = isCell ? info.cellWidth : undefined;
    const size = fitSize(font, text, fs, width);
    const lines = wrap(font, text, size, width);
    lines.forEach((line, i) => {
      const lw = font.widthOfTextAtSize(line, size);
      let x = isCell ? pos.x : pos.x + font.widthOfTextAtSize(' ', fs);
      if (isCell && info.align === 'center') x = pos.x - lw / 2;
      if (isCell && info.align === 'right') x = pos.x - lw;
      page.drawText(line, { x, y: pos.y - fs * 0.08 - i * size * 1.2, size, font, color: black });
    });
  }
  return pdf.save();
}
