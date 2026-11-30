const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const consoleLogs = [];
  page.on('console', msg => consoleLogs.push(msg.text()));
  
  // 1. 홈 화면
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  
  console.log('=== 1. 홈 화면 ===');
  const body1 = await page.evaluate(() => document.body.innerText.slice(0, 1000));
  console.log(body1.slice(0, 500));
  console.log('');
  
  // 2. 파일 선택 클릭 (LandingPage의 버튼)
  await page.click('[data-testid="btn-file-select"]');
  // file input 나타날 때까지 대기 (LandingPage 내부)
  await page.waitForTimeout(1000);
  // 모든 file input 중 첫 번째에 파일 설정
  const inputs = await page.$$('input[type="file"]');
  console.log('file input 개수:', inputs.length);
  // 실제 파일명 가져오기 (초성 문제로 하드코딩 불가)
  const fs = require('fs');
  const testDir = require('path').resolve(__dirname, 'data/test');
  const testFiles = fs.readdirSync(testDir).filter(f => f.endsWith('.hwpx'));
  const testFile = require('path').resolve(testDir, testFiles[0]);
  console.log('파일 경로:', testFile);
  if (inputs.length > 0) {
    await inputs[0].setInputFiles(testFile);
  }
  console.log('파일 선택 완료');
  
  // 3. 처리 대기 (파싱 + 필드 추출)
  await page.waitForTimeout(5000);
  
  console.log('=== 2. 업로드 후 작업 화면 ===');
  const body2 = await page.evaluate(() => document.body.innerText.slice(0, 3000));
  console.log(body2);
  console.log('');
  
  // 데이터 테스트ID
  const testIds = await page.evaluate(() => {
    const els = document.querySelectorAll('[data-testid]');
    return Array.from(els).map(el => ({
      id: el.getAttribute('data-testid'),
      text: el.textContent?.trim().slice(0, 150)
    }));
  });
  console.log('=== 데이터 테스트ID ===');
  testIds.forEach(t => console.log(t.id, '->', t.text));
  console.log('');
  
  // 콘솔 에러
  const errors = consoleLogs.filter(l => l.includes('Error') || l.includes('error'));
  if (errors.length > 0) {
    console.log('=== 콘솔 에러 ===');
    errors.forEach(e => console.log(e));
  } else {
    console.log('콘솔 에러 없음');
  }
  
  await browser.close();
})();
