// Jest 설정: @testing-library/jest-dom matchers 등록
// setupFilesAfterFramework로 실행되어 jsdom 환경 설정 후 matchers 확장
import '@testing-library/jest-dom';

// jsdom 환경에 없는 Web API 폴리필
if (typeof TextDecoder === 'undefined') {
  global.TextDecoder = class TextDecoder {
    decode(str: string | Buffer): string {
      if (typeof str === 'string') return str;
      return Buffer.from(str).toString('utf-8');
    }
  } as any;
}
if (typeof TextEncoder === 'undefined') {
  global.TextEncoder = class TextEncoder {
    encode(str: string): Uint8Array {
      return new TextEncoder().encode(str);
    }
  } as any;
}
