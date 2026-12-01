// 완성본 미리보기: 지금 값으로 채운 결과를 쪽 그림으로 만든다 (브라우저 안에서만).
import { fillForm, loadPdfFont, loadPdfJs } from '../document';
import { hasDatePattern } from '../text-fill';
import type { WorkFile } from '../types';
import { fillImage } from './images';

export interface PreviewPage {
  url: string;
  width: number; // CSS px
  height: number;
}

async function canvasesToPages(canvases: HTMLCanvasElement[], scale: number): Promise<PreviewPage[]> {
  return Promise.all(
    canvases.map(
      (c) =>
        new Promise<PreviewPage>((resolve, reject) =>
          c.toBlob((b) => (b ? resolve({ url: URL.createObjectURL(b), width: c.width / scale, height: c.height / scale }) : reject(new Error('render'))), 'image/png'),
        ),
    ),
  );
}

export async function buildPreview(file: WorkFile): Promise<PreviewPage[]> {
  if (!file.data) throw new Error('파일이 없어요.');
  const fields = file.fields.filter((f) => !f.excluded);
  const scale = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
  if (file.format === 'hwp' || file.format === 'hwpx') {
    const filled = await fillForm('hwpx', file.data, fields, fillImage);
    const { renderHwpxPages } = await import('../pdf/hwpx-pdf');
    return canvasesToPages(await renderHwpxPages(filled.bytes, scale), scale);
  }
  if (file.format === 'docx') {
    const prep = file.pdf;
    if (!prep || prep.status !== 'ready' || !prep.bytes || !prep.marks || !prep.positions) {
      throw new Error(prep?.status === 'error' ? prep.error || 'PDF 변환에 실패했어요.' : '완성본을 준비하는 중이에요. 잠시 후 다시 눌러 주세요.');
    }
    const { fillDocxPdf } = await import('../pdf/docx-pdf');
    const doc = file.doc;
    const bytes = await fillDocxPdf(prep.bytes, prep.marks, prep.positions, fields, fillImage, await loadPdfFont(), (f) => {
      const t = doc?.cells[f.target.id]?.text ?? doc?.paragraphs[f.target.id]?.text ?? '';
      return hasDatePattern(t) ? /년/.test(t) : true;
    });
    const pdfjs = await loadPdfJs();
    const pdf = await pdfjs.getDocument({ data: bytes }).promise;
    const canvases: HTMLCanvasElement[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      // PDF 1pt = 화면 1.333px (96dpi)
      const vp = page.getViewport({ scale: (96 / 72) * scale });
      const c = document.createElement('canvas');
      c.width = vp.width;
      c.height = vp.height;
      await page.render({ canvas: c, viewport: vp }).promise;
      canvases.push(c);
    }
    return canvasesToPages(canvases, scale);
  }
  throw new Error('PDF 양식은 보이는 그대로가 완성본이에요.');
}
