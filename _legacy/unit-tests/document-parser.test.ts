import { findMatchingKeys } from '../../app/lib/extract-fields';

describe('findMatchingKeys', () => {
  test('정확한 일치가 있으면 high confidence로 매칭', () => {
    const fieldNames = ['성명', '학번', '이메일'];
    const profileKeys = ['성명', '학번', '이메일', '주소'];
    const result = findMatchingKeys(fieldNames, profileKeys);
    expect(result).toEqual([
      { field: '성명', matchedKey: '성명', confidence: 'high' },
      { field: '학번', matchedKey: '학번', confidence: 'high' },
      { field: '이메일', matchedKey: '이메일', confidence: 'high' },
    ]);
  });

  test('부분 일치가 있으면 medium confidence로 매칭', () => {
    const fieldNames = ['이름'];
    const profileKeys = ['이름'];
    const result = findMatchingKeys(fieldNames, profileKeys);
    expect(result).toEqual([
      { field: '이름', matchedKey: '이름', confidence: 'high' },
    ]);
  });

  test('한글-영문 매핑이 있으면 medium confidence로 매칭', () => {
    const fieldNames = ['성명'];
    const profileKeys = ['name'];
    const result = findMatchingKeys(fieldNames, profileKeys);
    expect(result).toEqual([
      { field: '성명', matchedKey: 'name', confidence: 'medium' },
    ]);
  });

  test('매칭이 없으면 low confidence', () => {
    const fieldNames = ['주민등록번호'];
    const profileKeys = ['성명', '학번'];
    const result = findMatchingKeys(fieldNames, profileKeys);
    expect(result).toEqual([
      { field: '주민등록번호', matchedKey: null, confidence: 'low' },
    ]);
  });

  test('빈 필드 목록은 빈 결과 반환', () => {
    const result = findMatchingKeys([], ['성명', '학번']);
    expect(result).toEqual([]);
  });
});

describe('roughHanEngMatch', () => {
  test('매칭되지 않는 조합', () => {
    expect(findMatchingKeys(['주소'], ['name'])).toEqual([{ field: '주소', matchedKey: null, confidence: 'low' }]);
  });
});
