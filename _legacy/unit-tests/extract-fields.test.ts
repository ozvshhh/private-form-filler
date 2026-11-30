import { extractFieldsFromText } from '../../app/lib/extract-fields';

describe('extractFieldsFromText', () => {
  test('간단한 텍스트에서 필드 추출 - 콜론 앞부분만 이름으로 추출', () => {
    const text = `성명: 홍길동\n학번: 20231234\n학과: 컴퓨터공학과`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([
      { name: '성명', type: 'text' },
      { name: '학번', type: 'text' },
      { name: '학과', type: 'text' },
    ]);
  });

  test('이미지 관련 키워드 포함 시 image 타입', () => {
    const text = `통장 사본`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '통장 사본', type: 'image' }]);
  });

  test('콜론 패턴: "성명: 홍길동" → "성명"', () => {
    const text = `성명: 홍길동`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '성명', type: 'text' }]);
  });

  test('괄호 패턴: "(과제명)  학과명" → "학과명"', () => {
    const text = `(과제명)  학과명`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '학과명', type: 'text' }]);
  });

  test('괄호만 있는 라인: "(학번)" → "학번"', () => {
    const text = `(학번)`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '학번', type: 'text' }]);
  });

  test('괄호 앞 패턴: "기관명(학회)" → "기관명"', () => {
    const text = `기관명(학회)`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '기관명', type: 'text' }]);
  });

  test('단독 라인 - 흔한 필드명: "소속" → "소속"', () => {
    const text = `소속`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '소속', type: 'text' }]);
  });

  test('단독 라인 - 2~4자 한글: "출장" → "출장"', () => {
    const text = `출장`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '출장', type: 'text' }]);
  });

  test('단독 라인 - 흔한 필드명 아닌 것(5자+)은 제외', () => {
    const text = `안녕하세요`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([]);
  });

  test('콜론 + 괄호 + 단독 라인 혼합 (실제 HWPX 양식)', () => {
    const text = `【서식】

소속
(과제명)  학과명 
성명
(학번) 

출장
일정  
출장지  경유지 
기관명(학회) 
출장
목적`;
    const result = extractFieldsFromText(text);
    expect(result).toHaveLength(8);
    expect(result.map(f => f.name)).toContain('소속');
    expect(result.map(f => f.name)).toContain('학과명');
    expect(result.map(f => f.name)).toContain('성명');
    expect(result.map(f => f.name)).toContain('학번');
    expect(result.map(f => f.name)).toContain('출장');
    expect(result.map(f => f.name)).toContain('일정');
    expect(result.map(f => f.name)).toContain('기관명');
    expect(result.map(f => f.name)).toContain('목적');
  });

  test('중복 줄은 한 번만 포함', () => {
    const text = `성명: 홍길동
성명: 홍길동`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([{ name: '성명', type: 'text' }]);
  });

  test('길이 제한(20자)을 초과하는 줄은 제외', () => {
    const text = `아주 longo한 문자열입니다`;
    const result = extractFieldsFromText(text);
    expect(result).toEqual([]);
  });

  test('빈 텍스트는 빈 배열 반환', () => {
    const result = extractFieldsFromText('');
    expect(result).toEqual([]);
  });
});
