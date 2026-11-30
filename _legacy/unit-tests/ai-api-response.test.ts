/**
 * AI 추천 API 라우트 테스트
 * /api/ai/recommend 핸들러를 mocking하여 응답 파싱 → 연결 빌드 흐름 검증.
 */

import { NextRequest, NextResponse } from 'next/server';
import { buildConnectionsFromAiResponse } from '../../app/lib/extract-fields';

// API 라우트의 핵심 로직을 함수로 추출해서 테스트
// (실제 route.ts는 fetch 호출하지만, 여기선 응답 파싱 부분만 테스트)

interface AiResponseItem {
  field: string;
  suggestedConcept: string;
  candidateProfileKeys: string[];
  createNewKeySuggestion: string;
  confidence: 'high' | 'medium' | 'low';
  suggestedValueType: 'text' | 'image';
  isImageAttachment: boolean;
}

interface ProfileItem {
  key: string;
  type: 'text' | 'image';
}

/**
 * API 라우트에서 AI 응답을 받아 connections로 변환하는 핵심 로직.
 * (route.ts의 응답 처리 부분을 함수화)
 */
function processAiResponse(
  aiResponse: AiResponseItem[],
  existingProfile: ProfileItem[]
): Array<{
  field: string;
  suggestedProfileKey: string | null;
  confidence: 'high' | 'medium' | 'low';
  isImageAttachment: boolean;
  status: 'connected' | 'needs-selection' | 'new-item';
}> {
  return buildConnectionsFromAiResponse(aiResponse, existingProfile);
}

describe('AI 추천 API 응답 처리', () => {
  const mockProfile: ProfileItem[] = [
    { key: 'name', type: 'text' },
    { key: '학번', type: 'text' },
    { key: 'birth_date', type: 'text' },
    { key: 'phone', type: 'text' },
    { key: 'email', type: 'text' },
    { key: '통장 사본', type: 'image' },
  ];

  it('AI 응답에서 매칭된 키를 connected 상태로 변환한다', () => {
    const aiResponse: AiResponseItem[] = [
      {
        field: '성명',
        suggestedConcept: '이름',
        candidateProfileKeys: ['name', '성명'],
        createNewKeySuggestion: '',
        confidence: 'high',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
      {
        field: '생년월일',
        suggestedConcept: '생년월일',
        candidateProfileKeys: ['birth_date'],
        createNewKeySuggestion: '',
        confidence: 'high',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = processAiResponse(aiResponse, mockProfile);

    expect(result).toHaveLength(2);
    expect(result[0].status).toBe('connected');
    expect(result[0].suggestedProfileKey).toBe('name');
    expect(result[1].status).toBe('connected');
    expect(result[1].suggestedProfileKey).toBe('birth_date');
  });

  it('여러 후보 키 중 기존 프로필에 있는 첫 번째로 연결한다', () => {
    const aiResponse: AiResponseItem[] = [
      {
        field: '전화',
        suggestedConcept: '전화번호',
        candidateProfileKeys: ['phone', '전화번호', '핸드폰'],
        createNewKeySuggestion: '',
        confidence: 'high',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = processAiResponse(aiResponse, mockProfile);
    expect(result[0].suggestedProfileKey).toBe('phone');
    expect(result[0].status).toBe('connected');
  });

  it('새 키 제안이 있으면 new-item 상태로 제안한다', () => {
    const aiResponse: AiResponseItem[] = [
      {
        field: '학과',
        suggestedConcept: '학과',
        candidateProfileKeys: ['전공'],
        createNewKeySuggestion: '학과',
        confidence: 'medium',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = processAiResponse(aiResponse, mockProfile);
    expect(result[0].status).toBe('new-item');
    expect(result[0].suggestedProfileKey).toBe('학과');
  });

  it('이미지 첨부 필드는 image 타입으로 표시한다', () => {
    const aiResponse: AiResponseItem[] = [
      {
        field: '통장사본 첨부',
        suggestedConcept: '통장사본',
        candidateProfileKeys: ['통장 사본'],
        createNewKeySuggestion: '',
        confidence: 'high',
        suggestedValueType: 'image',
        isImageAttachment: true,
      },
    ];

    const result = processAiResponse(aiResponse, mockProfile);
    expect(result[0].isImageAttachment).toBe(true);
    expect(result[0].suggestedProfileKey).toBe('통장 사본');
    expect(result[0].status).toBe('connected');
  });

  it('후보 키 없고 새 키 제안도 없으면 needs-selection', () => {
    const aiResponse: AiResponseItem[] = [
      {
        field: '알 수 없는 칸',
        suggestedConcept: '미확인',
        candidateProfileKeys: [],
        createNewKeySuggestion: '',
        confidence: 'low',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = processAiResponse(aiResponse, mockProfile);
    expect(result[0].status).toBe('needs-selection');
    expect(result[0].suggestedProfileKey).toBeNull();
  });

  it('여러 필드 혼합 상태 반환', () => {
    const aiResponse: AiResponseItem[] = [
      {
        field: '성명',
        suggestedConcept: '이름',
        candidateProfileKeys: ['name'],
        createNewKeySuggestion: '',
        confidence: 'high',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
      {
        field: '사진 첨부',
        suggestedConcept: '증명사진',
        candidateProfileKeys: [],
        createNewKeySuggestion: '증명사진',
        confidence: 'medium',
        suggestedValueType: 'image',
        isImageAttachment: true,
      },
      {
        field: '모르는 칸',
        suggestedConcept: '미확인',
        candidateProfileKeys: [],
        createNewKeySuggestion: '',
        confidence: 'low',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ];

    const result = processAiResponse(aiResponse, mockProfile);
    expect(result).toHaveLength(3);
    expect(result[0].status).toBe('connected');
    expect(result[1].status).toBe('new-item');
    expect(result[1].isImageAttachment).toBe(true);
    expect(result[2].status).toBe('needs-selection');
  });

  it('빈 응답 배열은 빈 결과 반환', () => {
    const result = processAiResponse([], mockProfile);
    expect(result).toEqual([]);
  });
});

describe('API 라우트 응답 파싱 방어 로직', () => {
  // route.ts에서 AI 응답 파싱 시 JSON 추출 로직 테스트
  it('AI 응답이 순수 JSON 배열이면 정상 파싱', () => {
    const jsonResponse = JSON.stringify([
      {
        field: '성명',
        suggestedConcept: '이름',
        candidateProfileKeys: ['name'],
        createNewKeySuggestion: '',
        confidence: 'high',
        suggestedValueType: 'text',
        isImageAttachment: false,
      },
    ]);

    const parsed = JSON.parse(jsonResponse);
    expect(parsed).toBeInstanceOf(Array);
    expect(parsed[0].field).toBe('성명');
  });

  it('AI 응답에 다른 텍스트 섞여도 JSON 배열 추출', () => {
    const messyResponse = '```json\n[\n  {\n    "field": "성명",\n    "suggestedConcept": "이름",\n    "candidateProfileKeys": ["name"],\n    "createNewKeySuggestion": "",\n    "confidence": "high",\n    "suggestedValueType": "text",\n    "isImageAttachment": false\n  }\n]\n``` 일부 텍스트';

    const jsonMatch = messyResponse.match(/\[[\s\S]*\]/);
    expect(jsonMatch).not.toBeNull();

    const parsed = JSON.parse(jsonMatch![0]);
    expect(parsed).toBeInstanceOf(Array);
    expect(parsed[0].field).toBe('성명');
  });

  it('JSON 배열 없으면 파싱 실패 (방어 코드 경로)', () => {
    const badResponse = 'AI가 응답을 생성하지 못했습니다.';
    const jsonMatch = badResponse.match(/\[[\s\S]*\]/);
    expect(jsonMatch).toBeNull();
    // 이 경우 route.ts는 502 반환
  });
});
