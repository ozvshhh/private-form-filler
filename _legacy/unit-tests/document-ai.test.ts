/**
 * 문서 파싱 & AI 매칭 테스트
 * 실제 data/ 폴더의 문서에서 추출한 텍스트를 사용하여 필드 추출과 매칭을 검증.
 */

import { extractFieldsFromText, findMatchingKeys } from '../../app/lib/extract-fields';

// 실제 문서에서 추출한 텍스트 샘플 (앞서 HWPX 파싱으로 확인한 내용)
const SAMPLE_PRIVACY_AGREEMENT = `개인정보 수집 및 이용에 대한 동의
 ○ 개인정보 및 과세정보 수집ㆍ이용 목적
✓ 참여제한, 채무불이행 정보 등 신용조회
○ 수집하는 개인정보 및 과세정보 항목
✓ 개인 성명
✓ 성별
✓ 생년월일
✓ 국가연구자번호
✓ 소속기관
✓ 주소
✓ 전화번호
✓ 전자우편 주소
✓ 학력
✓ 경력
국가연구자번호 처리 동의
 ○ 국가연구자번호 처리 목적
개인 성명을 영문으로`;

const SAMPLE_BUSINESS_TRIP = `【서식】국내·외 출장신청서
출장 신청서
소속
학과명 ICT융합학부
학부생 성명
학번
20232011
출장
일정
출장지
경유지
기관명
목적
일시
장소
신청인
연구책임자`;

describe('텍스트 기반 필드 추출 (extractFieldsFromText)', () => {
  it('개인정보동의서 텍스트에서 주요 필드명을 추출한다', () => {
    const fields = extractFieldsFromText(SAMPLE_PRIVACY_AGREEMENT);
    const names = fields.map(f => f.name);

    expect(names).toContain('성별');
    expect(names).toContain('생년월일');
    expect(names).toContain('국가연구자번호');
    expect(names).toContain('주소');
    expect(names).toContain('전화번호');
    expect(names).toContain('전자우편 주소');
    expect(names.length).toBeGreaterThan(5);
  });

  it('출장신청서 텍스트에서 주요 필드명을 추출한다', () => {
    const fields = extractFieldsFromText(SAMPLE_BUSINESS_TRIP);
    const names = fields.map(f => f.name);

    expect(names).toContain('소속');
    expect(names).toContain('학부생 성명');
    expect(names).toContain('출장지');
    expect(names).toContain('기관명');
    expect(names).toContain('목적');
    expect(names).toContain('일정');
  });

  it('이미지 첨부 의심 키워드를 image 타입으로 분류한다', () => {
    const text = `성명\n생년월일\n통장사본 첨부\n사진\n전화번호`;
    const fields = extractFieldsFromText(text);
    const fieldMap = Object.fromEntries(fields.map(f => [f.name, f.type]));

    expect(fieldMap['통장사본 첨부']).toBe('image');
    expect(fieldMap['사진']).toBe('image');
    expect(fieldMap['성명']).toBe('text');
    expect(fieldMap['전화번호']).toBe('text');
  });

  it('짧은 라인(2~15자)만 필드 후보로 추출한다', () => {
    const text = `성명\n아주아주긴문장은필터링되어야만함\n학번\n전화`;
    const fields = extractFieldsFromText(text);
    const names = fields.map(f => f.name);

    expect(names).not.toContain('아주아주긴문장은필터링되어야만함');
    expect(names).toContain('성명');
    expect(names).toContain('학번');
  });

  it('중복 필드는 한 번만 추출한다', () => {
    const text = `성명\n성명\n학번\n학번`;
    const fields = extractFieldsFromText(text);
    expect(fields).toHaveLength(2);
  });

  it('추출된 필드는 ParsedField 인터페이스(name, type)를 따른다', () => {
    const fields = extractFieldsFromText('성명\n학번\n사진');
    for (const field of fields) {
      expect(field).toHaveProperty('name');
      expect(field).toHaveProperty('type');
      expect(['text', 'image']).toContain(field.type);
    }
  });
});

describe('키 매칭 (findMatchingKeys)', () => {
  const profileKeys = ['name', '학번', 'birth_date', 'phone', 'address', 'email', '통장 사본', '소속'];

  it('완전 일치하는 프로필 키는 high 자신감으로 매칭한다', () => {
    const result = findMatchingKeys(['name', '학번'], profileKeys);

    const nameResult = result.find(r => r.field === 'name');
    expect(nameResult?.matchedKey).toBe('name');
    expect(nameResult?.confidence).toBe('high');

    const 학번Result = result.find(r => r.field === '학번');
    expect(학번Result?.matchedKey).toBe('학번');
    expect(학번Result?.confidence).toBe('high');
  });

  it('부분 일치하는 프로필 키는 medium 자신감으로 매칭한다', () => {
    const result = findMatchingKeys(['성명', '생년월일'], profileKeys);

    const 성명Result = result.find(r => r.field === '성명');
    expect(성명Result?.matchedKey).not.toBeNull();
    expect(성명Result?.confidence).toBe('medium');

    const 생년월일Result = result.find(r => r.field === '생년월일');
    expect(생년월일Result?.matchedKey).not.toBeNull();
    expect(생년월일Result?.confidence).toBe('medium');
  });

  it('매칭되는 프로필 키가 없으면 low 자신감으로 null 반환', () => {
    const result = findMatchingKeys(['없는필드'], profileKeys);
    expect(result[0].matchedKey).toBeNull();
    expect(result[0].confidence).toBe('low');
  });

  it('여러 필드 동시 매칭', () => {
    const result = findMatchingKeys(
      ['name', '생년월일', '전화번호', '없는필드', '소속'],
      profileKeys
    );

    expect(result).toHaveLength(5);
    expect(result.find(r => r.field === 'name')?.matchedKey).toBe('name');
    expect(result.find(r => r.field === '소속')?.matchedKey).toBe('소속');
    expect(result.find(r => r.field === '없는필드')?.matchedKey).toBeNull();
  });

  it('출장신청서 필드명으로 실제 매칭 테스트', () => {
    const tripFields = ['소속', '성명', '학번', '출장지', '기관명', '목적', '일정', '경유지'];
    const result = findMatchingKeys(tripFields, profileKeys);

    const nameResult = result.find(r => r.field === '성명');
    expect(nameResult?.matchedKey).toBe('name');
    expect(nameResult?.confidence).toBe('medium');

    const 학번Result = result.find(r => r.field === '학번');
    expect(학번Result?.matchedKey).toBe('학번');
    expect(학번Result?.confidence).toBe('high');

    ['출장지', '기관명', '목적', '일정', '경유지'].forEach(field => {
      const r = result.find(r => r.field === field);
      expect(r?.matchedKey).toBeNull();
      expect(r?.confidence).toBe('low');
    });
  });
});
