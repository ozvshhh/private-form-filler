/**
 * @jest-environment node
 */
import { readFileSync } from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import { fillPdfForm, pdfFields, type PdfFormModel } from '../../app/lib/pdf/form';

const data = readFileSync(path.join(__dirname, '../../data/test/08_sample_form.pdf'));
const font = readFileSync(path.join(__dirname, '../../public/fonts/NanumGothic.ttf'));
// pdf.js로 읽은 결과와 같은 모양 (pdf.js는 Jest에서 돌리지 않는다)
const model: PdfFormModel = {
  pages: [{ width: 595, height: 842 }],
  widgets: [
    { id: 'name', page: 0, rect: [184, 724, 531, 748], kind: 'text', label: '성 명' },
    { id: 'Text5', page: 0, rect: [184, 596, 531, 620], kind: 'text', label: 'E-mail' },
    { id: 'agree', page: 0, rect: [260, 460, 276, 476], kind: 'check', label: '개인정보 수집·이용에 동의합니다.' },
    { id: 'Text8', page: 0, rect: [182, 392, 378, 448], kind: 'text', label: '신청인 서명' },
  ],
};

describe('PDF 양식', () => {
  it('필드 옆 글자로 칸 이름과 종류를 정한다', () => {
    const f = pdfFields(model);
    expect(f.map((x) => [x.name, x.valueType])).toEqual([
      ['성명', 'text'],
      ['E-mail', 'text'],
      ['개인정보 수집·이용에 동의합니다.', 'check'],
      ['신청인 서명', 'image'],
    ]);
  });

  it('채우고 평탄화한다 (입력 필드가 남지 않는다)', async () => {
    const f = pdfFields(model);
    f[0].value = { text: '홍길동' };
    f[2].value = { checked: true };
    const out = await fillPdfForm(data, model, f, async () => null, font);
    const pdf = await PDFDocument.load(out);
    expect(pdf.getForm().getFields()).toHaveLength(0);
    expect(pdf.getPageCount()).toBe(1);
  });
});
