const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // 네트워크 요청 수집
  const requests = [];
  page.on('request', req => {
    if (req.url().includes('/api/')) {
      requests.push({ url: req.url(), method: req.method() });
    }
  });
  page.on('response', resp => {
    if (resp.url().includes('/api/')) {
      requests.push({ url: resp.url(), status: resp.status(), method: resp.request().method() });
    }
  });
  
  const consoleLogs = [];
  page.on('console', msg => consoleLogs.push({ type: msg.type(), text: msg.text() }));
  
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.click('[data-testid="btn-file-select"]');
  await page.waitForTimeout(1000);
  
  const fs = require('fs');
  const testDir = require('path').resolve(__dirname, 'data/test');
  const testFiles = fs.readdirSync(testDir).filter(f => f.endsWith('.hwpx'));
  const testFile = require('path').resolve(testDir, testFiles[0]);
  
  const inputs = await page.$$('input[type="file"]');
  if (inputs.length > 0) {
    await inputs[0].setInputFiles(testFile);
  }
  console.log('파일 선택 완료');
  
  await page.waitForTimeout(5000);
  
  console.log('=== 업로드 후 ===');
  console.log('API 요청/응답:');
  requests.forEach(r => console.log(' ', r.method, r.url, r.status || ''));
  console.log('');
  
  const aiBtn = await page.$('[data-testid="btn-ai-call"]');
  if (aiBtn && !await aiBtn.isDisabled()) {
    console.log('AI 버튼 클릭');
    await aiBtn.click();
    
    await page.waitForTimeout(10000);
    
    console.log('=== AI 호출 후 API 로그 ===');
    requests.forEach(r => console.log(' ', r.method, r.url, r.status || ''));
    console.log('');
    
    console.log('=== 콘솔 메시지 ===');
    consoleLogs.forEach(l => console.log(' ', l.type, ':', l.text.slice(0, 200)));
    console.log('');
    
    const body = await page.evaluate(() => document.body.innerText.slice(0, 3000));
    console.log('=== 페이지 내용 ===');
    console.log(body.slice(0, 1500));
  } else {
    console.log('AI 버튼 없음 또는 비활성');
  }
  
  await browser.close();
})();
