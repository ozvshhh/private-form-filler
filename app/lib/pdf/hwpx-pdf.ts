// HWPX의 PDF로 받기 (ADR 003 4장): 채운 HWPX를 @rhwp/core로 쪽마다 캔버스에 그리고 pdf-lib로 묶는다.
// 모두 브라우저 안에서 한다. 채운 파일은 서버로 보내지 않는다.
import { PDFDocument } from 'pdf-lib';

let initPromise: Promise<typeof import('@rhwp/core')> | null = null;

/** @rhwp/core WASM을 한 번만 불러온다 (약 27MB, PDF로 받기를 처음 누를 때만) */
function initRhwp() {
  if (!initPromise) {
    initPromise = (async () => {
      const g = globalThis as unknown as { measureTextWidth?: (font: string, text: string) => number };
      if (!g.measureTextWidth) {
        const ctx = document.createElement('canvas').getContext('2d');
        let last = '';
        g.measureTextWidth = (font, text) => {
          if (!ctx) return text.length * 10;
          if (font !== last) {
            ctx.font = font;
            last = font;
          }
          return ctx.measureText(text).width;
        };
      }
      const mod = await import('@rhwp/core');
      await mod.default({ module_or_path: '/rhwp_bg.wasm' });
      return mod;
    })();
    initPromise.catch(() => (initPromise = null));
  }
  return initPromise;
}

const SCALE = 2; // 글자가 흐려지지 않게 2배로 그린다
const PX_TO_PT = 0.75; // 96dpi

/** HWPX를 쪽마다 캔버스에 그린다 (완성본 미리보기·PDF로 받기) */
export async function renderHwpxPages(hwpx: Uint8Array, scale = SCALE): Promise<HTMLCanvasElement[]> {
  const { HwpDocument } = await initRhwp();
  const doc = new HwpDocument(hwpx);
  try {
    const n = doc.pageCount();
    if (!n) throw new Error('쪽이 없어요.');
    const out: HTMLCanvasElement[] = [];
    for (let i = 0; i < n; i++) {
      const canvas = document.createElement('canvas');
      doc.renderPageToCanvas(i, canvas, scale);
      out.push(canvas);
    }
    return out;
  } finally {
    (doc as unknown as { free?: () => void }).free?.();
  }
}

export async function hwpxToPdf(hwpx: Uint8Array): Promise<Uint8Array> {
  const canvases = await renderHwpxPages(hwpx, SCALE);
  const pdf = await PDFDocument.create();
  {
    for (const canvas of canvases) {
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('render'))), 'image/png'),
      );
      const img = await pdf.embedPng(new Uint8Array(await blob.arrayBuffer()));
      const w = (canvas.width / SCALE) * PX_TO_PT;
      const h = (canvas.height / SCALE) * PX_TO_PT;
      const page = pdf.addPage([w, h]);
      page.drawImage(img, { x: 0, y: 0, width: w, height: h });
    }
  }
  return pdf.save();
}
