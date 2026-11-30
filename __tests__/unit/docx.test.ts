/**
 * @jest-environment node
 */
import '../../scripts/lib/node-dom';
import { readFileSync } from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { parseDocx } from '../../app/lib/docx/model';
import { fillDocx } from '../../app/lib/docx/fill';
import { makeMarkedDocx, MARKER_RE } from '../../app/lib/docx/markers';
import { fallbackExtract, normalizeFields, supplementFields } from '../../app/lib/fields/extract';

const buf = readFileSync(path.join(__dirname, '../../data/test/07_sample_form.docx'));
const ab = () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;

async function fieldsOf() {
  const doc = await parseDocx(buf);
  return { doc, fields: supplementFields(doc, normalizeFields(doc, fallbackExtract(doc))) };
}

describe('DOCX 읽기', () => {
  it('병합 셀(가로·세로)을 하나의 셀로 읽는다', async () => {
    const doc = await parseDocx(buf);
    expect(doc.cells['t0-r1-c0']).toMatchObject({ text: '신청자', rowSpan: 3, colSpan: 1 });
    expect(doc.cells['t0-r4-c2']).toMatchObject({ colSpan: 3 });
    expect(doc.cells['t0-r2-c0']).toBeUndefined();
  });
  it('기본 방식으로 칸을 찾는다', async () => {
    const { fields } = await fieldsOf();
    const names = fields.map((f) => f.name);
    expect(names).toEqual(expect.arrayContaining(['성명', '학번', '이메일', '주최', '주관', '대회일자', '개인정보 수집 동의', '신청자 서명', '작성일', '신청자']));
    expect(fields.find((f) => f.name === '개인정보 수집 동의')!.valueType).toBe('check');
  });
});

describe('DOCX 채우기', () => {
  it('값이 들어가고, 넘치는 글자는 줄인다', async () => {
    const { fields } = await fieldsOf();
    const set = (n: string, v: object) => (fields.find((f) => f.name === n)!.value = v);
    set('성명', { text: '홍길동' });
    set('이메일', { text: 'very.long.email.address.for.testing@univ.example.ac.kr' });
    set('주최', { text: 'SW사업단' });
    set('개인정보 수집 동의', { checked: true });
    set('작성일', { date: '2026-12-01' });
    const out = await fillDocx(buf, fields, async () => null);
    const doc = await parseDocx(out);
    expect(doc.cells['t0-r1-c2'].text).toBe('홍길동');
    expect(doc.cells['t0-r5-c2'].text).toBe('-주최: SW사업단\n-주관: ');
    expect(doc.cells['t0-r7-c1'].text).toBe('동의함 ■   동의하지 않음 □');
    expect(Object.values(doc.paragraphs).some((p) => p.text.includes('2026년 12월 1일'))).toBe(true);
    const xml = await (await JSZip.loadAsync(out)).file('word/document.xml')!.async('string');
    expect(xml).toMatch(/<w:sz w:val="1[4-9]"\/>/);
  });
});

describe('PDF로 받기 위치 표시', () => {
  it('칸마다 표시를 넣고, 값은 넣지 않는다', async () => {
    const { fields } = await fieldsOf();
    fields[0].value = { text: '비밀값' };
    const { bytes, marks } = await makeMarkedDocx(ab(), fields);
    const xml = await (await JSZip.loadAsync(bytes)).file('word/document.xml')!.async('string');
    const found = [...xml.matchAll(MARKER_RE)].map((m) => Number(m[1]));
    expect(found.sort((a, b) => a - b)).toEqual(Object.keys(marks).map(Number).sort((a, b) => a - b));
    expect(xml).not.toContain('비밀값');
    // 날짜 자리는 시작·끝 두 개
    const dateField = fields.find((f) => f.target.kind === 'date-pattern')!;
    expect(Object.values(marks).filter((m) => m.fieldId === dateField.id).map((m) => m.role).sort()).toEqual(['end', 'start']);
  });
});
