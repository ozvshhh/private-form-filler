import { fillCheckBox, fillDatePattern, fitFontHeight, hasDatePattern, insertAfterLabel, replaceDatePattern } from '../../app/lib/text-fill';

describe('날짜 자리 (D-26)', () => {
  it('"년 월 일" 형식을 따른다', () => {
    expect(fillDatePattern('            년       월       일', '2026-12-01')).toBe('        2026년 12월 1일');
  });
  it('"2026.  .  ." 형식을 따른다', () => {
    expect(fillDatePattern('2026.   .   .', '2026-12-01')).toBe('2026. 12. 1.');
  });
  it('"생년월일" 같은 낱말은 날짜 자리가 아니다', () => {
    expect(hasDatePattern('개인 성명(영문), 성별, 생년월일, 국가연구자번호')).toBe(false);
    expect(hasDatePattern('2024. 05. 01. ∼ 2031. 12. 31.')).toBe(false);
  });
  it('프로필의 날짜 글자는 그대로 넣는다', () => {
    expect(replaceDatePattern('작성일:     년    월    일', '2026.10.29.')).toBe('작성일: 2026.10.29.');
  });
});

describe('라벨 뒤에 넣기', () => {
  it('라벨 뒤 공백을 값 길이만큼 줄인다', () => {
    expect(insertAfterLabel('성명 :                학번 : ', '성명', '홍길동')).toBe('성명 : 홍길동            학번 : ');
  });
  it('공백이 다른 라벨도 찾는다', () => {
    expect(insertAfterLabel('-주최: ', '-주최:', 'SW사업단')).toBe('-주최: SW사업단');
    expect(insertAfterLabel('신 청 인 : ', '신청인', '홍길동')).toBe('신 청 인 : 홍길동');
  });
  it('라벨이 없으면 null', () => {
    expect(insertAfterLabel('장소', '성명', 'x')).toBeNull();
  });
});

describe('체크 칸', () => {
  it('라벨 뒤 □를 ■로', () => {
    expect(fillCheckBox('동의함 □  동의하지 않음 □', '동의함')).toBe('동의함 ■  동의하지 않음 □');
  });
});

describe('칸에 맞추기 (D-32)', () => {
  it('넘치면 줄이고 최소 7pt', () => {
    expect(fitFontHeight('홍길동', 10000, 1000)).toBe(1000);
    const h = fitFontHeight('very.long.email.address.for.testing@univ.example.ac.kr', 13000, 1000);
    expect(h).toBeLessThan(1000);
    expect(h).toBeGreaterThanOrEqual(700);
    expect(fitFontHeight('가'.repeat(200), 5000, 1000)).toBe(700);
  });
});
