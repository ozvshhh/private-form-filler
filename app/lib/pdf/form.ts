// 입력 필드(AcroForm)가 있는 PDF 양식 (ADR 003 2장·4장).
// 칸 = 입력 필드. 칸 이름은 필드 왼쪽(없으면 위) 글자에서 정한다. 채우기는 pdf-lib로 브라우저 안에서 한다.
import fontkit from '@pdf-lib/fontkit';
import { PDFArray, PDFCheckBox, PDFDocument, PDFName, PDFRef, PDFTextField, type PDFFont } from 'pdf-lib';
import { cleanName, inferValueType, newFieldId } from '../fields/extract';
import type { FillImage } from '../hwpx/fill';
import { valueToText } from '../text-fill';
import type { FieldValueType, FormField } from '../types';

export interface PdfWidget {
  id: string; // 필드 이름
  page: number;
  rect: [number, number, number, number]; // x1, y1, x2, y2 (PDF 좌표)
  kind: 'text' | 'check' | 'other';
  label: string;
}

export interface PdfFormModel {
  pages: { width: number; height: number }[];
  widgets: PdfWidget[];
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
  height: number;
}
interface AnnotationLike {
  subtype?: string;
  fieldName?: string;
  fieldType?: string;
  rect?: number[];
  checkBox?: boolean;
  radioButton?: boolean;
  pushButton?: boolean;
  readOnly?: boolean;
}
interface PageLike {
  getViewport(o: { scale: number }): { width: number; height: number };
  getTextContent(): Promise<{ items: unknown[] }>;
  getAnnotations(): Promise<unknown[]>;
}
export interface PdfJsLike {
  getDocument(src: { data: Uint8Array }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<PageLike> }> };
}

/** 필드 왼쪽 같은 줄의 글자, 없으면 바로 위 글자 */
function findLabel(rect: number[], items: TextItemLike[]): string {
  const [x1, y1, , y2] = rect;
  const midY = (y1 + y2) / 2;
  const texts = items.filter((t) => t.str.trim());
  const sameLine = texts
    .filter((t) => {
      const ty = t.transform[5];
      const th = t.height || Math.abs(t.transform[3]) || 10;
      return ty - th * 0.3 <= midY + 6 && ty + th >= midY - 6 && t.transform[4] + t.width <= x1 + 4;
    })
    .sort((a, b) => b.transform[4] + b.width - (a.transform[4] + a.width));
  if (sameLine.length) {
    // 가장 가까운 글자와 그 왼쪽으로 이어진 글자들
    const nearest = sameLine[0];
    if (x1 - (nearest.transform[4] + nearest.width) < 220) return nearest.str;
  }
  const above = texts
    .filter((t) => t.transform[5] > y2 && t.transform[5] - y2 < 30 && t.transform[4] < rect[2] && t.transform[4] + t.width > x1 - 40)
    .sort((a, b) => a.transform[5] - b.transform[5]);
  return above[0]?.str || '';
}

export async function parsePdfForm(pdfjs: PdfJsLike, data: Uint8Array): Promise<PdfFormModel> {
  const doc = await pdfjs.getDocument({ data: data.slice() }).promise;
  const model: PdfFormModel = { pages: [], widgets: [] };
  const seen = new Set<string>();
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    model.pages.push({ width: vp.width, height: vp.height });
    const [anns, content] = await Promise.all([page.getAnnotations(), page.getTextContent()]);
    const items = content.items as TextItemLike[];
    for (const raw of anns) {
      const a = raw as AnnotationLike;
      if (a.subtype !== 'Widget' || !a.fieldName || !a.rect || a.readOnly || a.pushButton) continue;
      if (seen.has(a.fieldName)) continue; // 같은 이름 필드는 하나로
      seen.add(a.fieldName);
      const kind = a.fieldType === 'Tx' ? 'text' : a.fieldType === 'Btn' && (a.checkBox || !a.radioButton) ? 'check' : 'other';
      if (kind === 'other') continue;
      model.widgets.push({ id: a.fieldName, page: i - 1, rect: a.rect as PdfWidget['rect'], kind, label: findLabel(a.rect, items) });
    }
  }
  return model;
}

/** 입력 필드를 칸으로 (AI 없이: 필드가 곧 칸이다) */
export function pdfFields(model: PdfFormModel): FormField[] {
  return model.widgets.map((w) => {
    const name = cleanName(w.label) || cleanName(w.id.replace(/[_.]/g, ' ')) || '칸';
    let valueType: FieldValueType = w.kind === 'check' ? 'check' : inferValueType(name);
    if (w.kind === 'text' && valueType === 'check') valueType = 'text';
    return { id: newFieldId(), name, valueType, target: { kind: 'cell', id: w.id }, status: 'manual', candidates: [] };
  });
}

const MIN_PT = 7;

function fitSize(font: PDFFont, text: string, width: number, base: number): number {
  let s = base;
  while (s > MIN_PT && font.widthOfTextAtSize(text, s) > width) s -= 0.5;
  return Math.max(MIN_PT, s);
}

export async function fillPdfForm(
  data: ArrayBuffer | Uint8Array,
  model: PdfFormModel,
  fields: FormField[],
  getImage: (id: string) => Promise<FillImage | null>,
  fontBytes: ArrayBuffer | Uint8Array,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(data);
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontBytes, { subset: false });
  const form = pdf.getForm();
  const pages = pdf.getPages();
  const widgets = new Map(model.widgets.map((w) => [w.id, w]));
  // 이미지는 평탄화 뒤에 그린다 (필드 모양이 위를 덮지 않게)
  const images: (() => Promise<void>)[] = [];

  for (const f of fields) {
    if (f.excluded || !f.value) continue;
    const w = widgets.get(f.target.id);
    if (!w) continue;
    const field = form.getFieldMaybe(w.id);
    if (!field) continue;
    const v = f.value;
    const [x1, y1, x2, y2] = w.rect;
    const bw = Math.abs(x2 - x1);
    const bh = Math.abs(y2 - y1);

    if (f.valueType === 'image') {
      if (!v.imageId) continue;
      const img = await getImage(v.imageId);
      const page = pages[w.page];
      if (!img || !page) continue;
      form.removeField(field);
      images.push(async () => {
        const emb = img.ext === 'png' ? await pdf.embedPng(img.bytes) : await pdf.embedJpg(img.bytes);
        // 비율 유지, 줄이기만, 가운데 (D-32). px → pt 0.75
        const s = Math.min(bw / img.width, bh / img.height, 0.75);
        const iw = img.width * s;
        const ih = img.height * s;
        page.drawImage(emb, { x: Math.min(x1, x2) + (bw - iw) / 2, y: Math.min(y1, y2) + (bh - ih) / 2, width: iw, height: ih });
      });
      continue;
    }
    if (field instanceof PDFCheckBox) {
      if (f.valueType === 'check' && v.checked) field.check();
      continue;
    }
    if (field instanceof PDFTextField) {
      const text = valueToText(f.valueType, v);
      if (!text) continue;
      field.setText(text);
      field.setFontSize(fitSize(font, text, bw - 4, Math.min(11, Math.max(MIN_PT, bh * 0.6))));
    }
  }
  form.updateFieldAppearances(font);
  form.flatten();
  for (const draw of images) await draw();
  // 평탄화 뒤 쪽의 주석 목록에 지운 위젯 참조가 남는다(pdf-lib). 없는 객체를 가리키는 참조를 뺀다
  for (const page of pdf.getPages()) {
    const annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
    if (!annots) continue;
    const keep = annots.asArray().filter((ref) => !(ref instanceof PDFRef) || pdf.context.lookup(ref) !== undefined);
    if (keep.length) page.node.set(PDFName.of('Annots'), pdf.context.obj(keep));
    else page.node.delete(PDFName.of('Annots'));
  }
  return pdf.save();
}
