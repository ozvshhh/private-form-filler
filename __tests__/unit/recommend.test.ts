import { decide, THRESHOLD } from '../../app/lib/match/recommend';
import { addToProfile } from '../../app/lib/profile/ops';
import type { ProfileItem } from '../../app/lib/types';

const now = '2026-11-30T00:00:00Z';
const profile: ProfileItem[] = [
  { key: '이름', type: 'text', values: [{ id: 'n', text: '홍길동' }], updatedAt: now },
  { key: '학번', type: 'text', values: [{ id: 's', text: '20231234' }], updatedAt: now },
  { key: '이메일', type: 'text', values: [{ id: 'm1', text: 'a@x.kr' }, { id: 'm2', text: 'b@x.kr' }], updatedAt: now },
  { key: '서명', type: 'image', values: [{ id: 'g', imageId: 'img1' }], updatedAt: now },
];

describe('칸 상태 결정 (SRS 6-4)', () => {
  it('표준 이름이 같은 키가 하나면 자동 채움', () => {
    const d = decide({ name: '성명', concept: '이름', valueType: 'text' }, profile, { 이름: 1, 학번: 0.88, 이메일: 0.8 });
    expect(d.status).toBe('auto');
    expect(d.value).toEqual({ text: '홍길동' });
  });
  it('값이 여러 개면 확인 필요', () => {
    const d = decide({ name: '이메일', valueType: 'text' }, profile, { 이름: 0.8, 학번: 0.7, 이메일: 1 });
    expect(d.status).toBe('needs');
    expect(d.candidates.map((c) => c.text)).toEqual(['a@x.kr', 'b@x.kr']);
    expect(d.suggestKey).toBe('이메일');
  });
  it('유사도가 애매하면 확인 필요이고, 직접 입력 값은 그 키에 더하지 않는다', () => {
    const d = decide({ name: '학년', valueType: 'text' }, profile, { 이름: 0.7, 학번: 0.91, 이메일: 0.6 });
    expect(d.status).toBe('needs');
    expect(d.suggestKey).toBeUndefined();
  });
  it('낮으면 직접 입력 필요, 체크 칸은 항상 직접 입력 필요', () => {
    expect(decide({ name: '주민등록번호', valueType: 'text' }, profile, { 이름: 0.5 }).status).toBe('manual');
    expect(decide({ name: '동의', valueType: 'check' }, profile, { 이름: 1 }).status).toBe('manual');
  });
  it('이미지 칸은 이미지 키만 본다', () => {
    const d = decide({ name: '자필서명', concept: '서명', valueType: 'image' }, profile, { 서명: 1, 이름: 1 });
    expect(d.status).toBe('auto');
    expect(d.value).toEqual({ imageId: 'img1' });
  });
  it('기준값', () => expect(THRESHOLD.AUTO).toBeGreaterThan(THRESHOLD.MID));
});

describe('프로필 저장 (D-25)', () => {
  it('같은 값이 있으면 새 키를 만들지 않는다', () => {
    const r = addToProfile(profile, { fieldName: '신청인', type: 'text', text: '홍길동' });
    expect(r.profile).toBe(profile);
    expect(r.key).toBe('이름');
  });
  it('추천 키가 있으면 그 키에 값을 더한다', () => {
    const r = addToProfile(profile, { fieldName: 'E-mail', suggestKey: '이메일', type: 'text', text: 'c@x.kr' });
    expect(r.profile.find((p) => p.key === '이메일')!.values).toHaveLength(3);
  });
  it('없으면 칸 이름으로 새 키', () => {
    const r = addToProfile(profile, { fieldName: '학년', type: 'text', text: '2학년' });
    expect(r.key).toBe('학년');
    expect(r.profile).toHaveLength(profile.length + 1);
  });
});
