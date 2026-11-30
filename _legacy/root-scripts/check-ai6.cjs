const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  let aiRequestBody = null;
  page.on('request', async req => {
    if (req.url().includes('/api/ai/recommend')) {
      try { aiRequestBody = await req.postDataJSON(); } catch(e) { aiRequestBody = await req.postData(); }
    }
  });
  
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.click('[data-testid="btn-file-select"]');
  await page.waitForTimeout(1000);
  
  const fs = require('fs');
  const testDir = require('path').resolve(__dirname, 'data/test');
  const testFiles = fs.readdirSync(testDir).filter(f => f.endsWith('.hwpx'));
  const testFile = require('path').resolve(testDir, testFiles[0]);
  
  const inputs = await page.$$('input[type="file"]');
  if (inputs.length > 0) await inputs[0].setInputFiles(testFile);
  console.log('파일 선택 완료');
  
  await page.waitForTimeout(5000);
  
  const aiBtn = await page.$('[data-testid="btn-ai-call"]');
  if (aiBtn && !await aiBtn.isDisabled()) {
    console.log('AI 버튼 클릭');
    await aiBtn.click();
    await page.waitForTimeout(10000);
    
    console.log('');
    console.log('=== AI 요청 fieldNames ===');
    if (aiRequestBody) {
      console.log(JSON.stringify(aiRequestBody, null, 2));
    } else {
      console.log('요청 본문 없음');
    }
  } else {
    console.log('AI 버튼 없음/비활성');
  }
  
  await browser.close();
})();
