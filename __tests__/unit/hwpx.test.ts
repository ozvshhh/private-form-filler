/**
 * @jest-environment node
 */
import '../../scripts/lib/node-dom';
import { readFileSync } from 'fs';
import path from 'path';
import { parseHwpx } from '../../app/lib/hwpx/model';
import { fillHwpx } from '../../app/lib/hwpx/fill';
import { cleanName, fallbackExtract, normalizeFields, supplementFields } from '../../app/lib/fields/extract';

const form = readFileSync(path.join(__dirname, '../../public/demo/02_program_application.hwpx'));

describe('칸 정리', () => {
  it('띄어 쓴 라벨을 붙인다', () => {
    expect(cleanName('성 명')).toBe('성명');
    expect(cleanName('소 속(학과)')).toBe('소속(학과)');
    expect(cleanName('경진대회 규모 및 성격')).toBe('경진대회 규모 및 성격');
    expect(cleanName('-주최: ')).toBe('주최');
  });
});

describe('HWPX 읽기·채우기', () => {
  it('AI가 라벨 셀을 고르면 오른쪽 빈 셀로 옮기고, 글자 있는 셀에는 이미지 칸을 만들지 않는다', async () => {
    const doc = await parseHwpx(form);
    const f = normalizeFields(doc, [
      { name: '성명', valueType: 'text', targetId: 't0-r2-c1', targetKind: 'cell' },
      { name: '신청자 서명', valueType: 'image', targetId: 't0-r11-c0', targetKind: 'cell' },
    ]);
    expect(f).toHaveLength(1);
    expect(f[0].target).toEqual({ kind: 'cell', id: 't0-r2-c2' });
  });

  it('채운 뒤 다시 읽으면 값이 들어 있고 다른 글자는 그대로다', async () => {
    const doc = await parseHwpx(form);
    const fields = supplementFields(doc, normalizeFields(doc, fallbackExtract(doc)));
    const byName = (n: string) => fields.find((x) => x.name === n)!;
    byName('성명').value = { text: '홍길동' };
    byName('주최').value = { text: 'SW사업단' };
    fields.filter((x) => x.target.kind === 'date-pattern').forEach((x) => (x.value = { date: '2026-12-01' }));
    const out = await fillHwpx(form, fields, async () => null);
    const doc2 = await parseHwpx(out);
    expect(doc2.cells['t0-r2-c2'].text).toBe('홍길동');
    expect(doc2.cells['t0-r8-c2'].text).toBe('-주최: SW사업단\n-주관: ');
    expect(doc2.cells['t0-r11-c0'].text).toContain('2026년 12월 1일');
    expect(doc2.cells['t0-r11-c0'].text).toContain('신청자 :');
    expect(doc2.cells['t0-r2-c1'].text).toBe('성 명');
  });
});
