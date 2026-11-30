// mammoth가 SSR에서 document 접근하는가 테스트
try {
  const mammoth = require('mammoth');
  console.log('mammoth require 성공, type:', typeof mammoth);
  if (typeof document !== 'undefined') {
    console.log('document 접근 가능 (브라우저 환경)');
  } else {
    console.log('document 접근 불가 (Node.js 환경)');
  }
} catch (e) {
  console.log('mammoth require 실패:', e.message);
}
