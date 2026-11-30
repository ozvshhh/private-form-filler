const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // 콘솔 메시지 수집
  const consoleLogs = [];
  page.on('console', msg => consoleLogs.push(msg.text()));
  
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  
  // 현재 페이지 내용
  const title = await page.title();
  console.log('페이지 제목:', title);
  
  const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 3000));
  console.log('=== 페이지 텍스트 ===');
  console.log(bodyText);
  console.log('');
  
  // 데이터 테스트ID 요소
  const testIds = await page.evaluate(() => {
    const els = document.querySelectorAll('[data-testid]');
    return Array.from(els).map(el => ({
      id: el.getAttribute('data-testid'),
      text: el.textContent?.slice(0, 100)
    }));
  });
  console.log('=== 데이터 테스트ID ===');
  testIds.forEach(t => console.log(t.id, '->', t.text));
  console.log('');
  
  // 콘솔 로그
  if (consoleLogs.length > 0) {
    console.log('=== 콘솔 로그 (최근 10개) ===');
    consoleLogs.slice(-10).forEach(l => console.log(l));
  }
  
  await browser.close();
})();
