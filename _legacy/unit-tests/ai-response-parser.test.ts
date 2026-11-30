/**
 * AI 응답 파싱 로직 테스트
 * 
 * AI가 반환한 JSON 응답을 앱 내부 상태로 변환하는 로직을 검증.
 * 실제 fetch는 mocking하여 AI 호출 없이 테스트.
 */

import { buildConnectionsFromAiResponse } from '../../app/lib/extract-fields';

describe('AI 응답 파싱', () => {
  const mockExistingProfile: Array<{ key: string; type: 'text' | 'image' }> = [
    { key: '이름', type: 'text' },
    { key: '학번', type: 'text' },
    { key: '통장사본', type: 'image' },
  ];

  it('기존 프로필에 매칭되는 키는 connected 상태로 연결한다', () => {
    const aiResponse: Array<{
      field: string;
      suggestedConcept: string;
      candidateProfileKeys: string[];
      createNewKeySuggestion: string;
      confidence: 'high' | 'medium' | 'low';
      suggestedValueType: 'text' | 'image';
      isImageAttachment: boolean;
    }> = [
      {
        field: '성명',
        suggestedConcept: '이름',
        candidateProfileKeys: ['이름', '성명'],
        createNewKeySuggestion: '성명',
        confidence: 'high',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
      {
        field: '학번',
        suggestedConcept: '학번',
        candidateProfileKeys: ['학번'],
        createNewKeySuggestion: '학번',
        confidence: 'high',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = buildConnectionsFromAiResponse(aiResponse, mockExistingProfile);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      field: '성명',
      suggestedProfileKey: '이름',
      confidence: 'high',
      isImageAttachment: false,
      status: 'connected',
    });
    expect(result[1]).toEqual({
      field: '학번',
      suggestedProfileKey: '학번',
      confidence: 'high',
      isImageAttachment: false,
      status: 'connected',
    });
  });

  it('기존 프로필에 없는 키는 new-item 상태로 제안한다', () => {
    const aiResponse: Array<{
      field: string;
      suggestedConcept: string;
      candidateProfileKeys: string[];
      createNewKeySuggestion: string;
      confidence: 'high' | 'medium' | 'low';
      suggestedValueType: 'text' | 'image';
      isImageAttachment: boolean;
    }> = [
      {
        field: '학과',
        suggestedConcept: '학과',
        candidateProfileKeys: ['전공', '학과'],
        createNewKeySuggestion: '학과',
        confidence: 'medium',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = buildConnectionsFromAiResponse(aiResponse, mockExistingProfile);

    expect(result[0]).toEqual({
      field: '학과',
      suggestedProfileKey: '학과',
      confidence: 'medium',
      isImageAttachment: false,
      status: 'new-item',
    });
  });

  it('후보 키가 없으면 needs-selection 상태로 표시한다', () => {
    const aiResponse: Array<{
      field: string;
      suggestedConcept: string;
      candidateProfileKeys: string[];
      createNewKeySuggestion: string;
      confidence: 'high' | 'medium' | 'low';
      suggestedValueType: 'text' | 'image';
      isImageAttachment: boolean;
    }> = [
      {
        field: '전화번호',
        suggestedConcept: '연락처',
        candidateProfileKeys: [],
        createNewKeySuggestion: '',
        confidence: 'low',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = buildConnectionsFromAiResponse(aiResponse, mockExistingProfile);

    expect(result[0]).toEqual({
      field: '전화번호',
      suggestedProfileKey: null,
      confidence: 'low',
      isImageAttachment: false,
      status: 'needs-selection',
    });
  });

  it('이미지 첨부 칸은 isImageAttachment true로 표시한다', () => {
    const aiResponse: Array<{
      field: string;
      suggestedConcept: string;
      candidateProfileKeys: string[];
      createNewKeySuggestion: string;
      confidence: 'high' | 'medium' | 'low';
      suggestedValueType: 'text' | 'image';
      isImageAttachment: boolean;
    }> = [
      {
        field: '통장사본 첨부',
        suggestedConcept: '통장사본',
        candidateProfileKeys: ['통장사본'],
        createNewKeySuggestion: '통장사본',
        confidence: 'high',
        suggestedValueType: 'image',
        isImageAttachment: true,
      },
    ];

    const result = buildConnectionsFromAiResponse(aiResponse, mockExistingProfile);

    expect(result[0]).toEqual({
      field: '통장사본 첨부',
      suggestedProfileKey: '통장사본',
      confidence: 'high',
      isImageAttachment: true,
      status: 'connected',
    });
  });

  it('빈 응답 배열이면 빈 결과 배열을 반환한다', () => {
    const result = buildConnectionsFromAiResponse([], mockExistingProfile);
    expect(result).toEqual([]);
  });
});
