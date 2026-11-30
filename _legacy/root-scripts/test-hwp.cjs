try {
  const { HwpxReader } = require('hwp-convert');
  console.log('hwp-convert require 성공');
  console.log('HwpxReader:', typeof HwpxReader);
  if (typeof document !== 'undefined') {
    console.log('document 접근 가능');
  } else {
    console.log('document 접근 불가');
  }
} catch (e) {
  console.log('hwp-convert require 실패:', e.message);
}
