// 형식별 읽기·채우기 입구. HWP는 서버에서 HWPX로 바꾼 뒤 HWPX로 다룬다.
import { fillDocx } from './docx/fill';
import { parseDocx } from './docx/model';
import { fillHwpx, type FillImage } from './hwpx/fill';
import { parseHwpx } from './hwpx/model';
import type { FormField, ParsedDoc } from './types';

/** 실제로 읽고 채우는 형식 */
export type DocKind = 'hwpx' | 'docx';

export function parseForm(kind: DocKind, buf: ArrayBuffer): Promise<ParsedDoc> {
  return kind === 'docx' ? parseDocx(buf) : parseHwpx(buf);
}

export async function fillForm(
  kind: DocKind,
  buf: ArrayBuffer,
  fields: FormField[],
  getImage: (id: string) => Promise<FillImage | null>,
): Promise<{ bytes: Uint8Array; ext: string; mime: string }> {
  if (kind === 'docx') {
    return { bytes: await fillDocx(buf, fields, getImage), ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  }
  return { bytes: await fillHwpx(buf, fields, getImage), ext: 'hwpx', mime: 'application/hwp+zip' };
}

// ── DOCX의 PDF로 받기 (브라우저 전용) ──
let fontCache: Promise<ArrayBuffer> | null = null;
export function loadPdfFont(): Promise<ArrayBuffer> {
  fontCache ||= fetch('/fonts/NanumGothic.ttf').then((r) => {
    if (!r.ok) throw new Error('font');
    return r.arrayBuffer();
  });
  fontCache.catch(() => (fontCache = null));
  return fontCache;
}

export async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  return pdfjs;
}
