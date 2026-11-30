const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // AI 응답 본문 가로채기
  let aiResponseBody = null;
  page.on('response', async resp => {
    if (resp.url().includes('/api/ai/recommend')) {
      try {
        aiResponseBody = await resp.json();
      } catch(e) {
        aiResponseBody = await resp.text();
      }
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
  if (inputs.length > 0) {
    await inputs[0].setInputFiles(testFile);
  }
  console.log('파일 선택 완료');
  
  await page.waitForTimeout(5000);
  
  console.log('=== 업로드 후 필드 ===');
  const fieldsBefore = await page.$$eval('[data-testid^="field-item-"]', els =>
    els.map(el => el.textContent?.trim().slice(0, 100))
  );
  fieldsBefore.forEach((f, i) => console.log(i+1, '.', f));
  console.log('');
  
  const aiBtn = await page.$('[data-testid="btn-ai-call"]');
  if (aiBtn && !await aiBtn.isDisabled()) {
    console.log('AI 버튼 클릭');
    await aiBtn.click();
    await page.waitForTimeout(10000);
    
    console.log('');
    console.log('=== AI 응답 본문 ===');
    console.log(JSON.stringify(aiResponseBody, null, 2).slice(0, 1200));
    console.log('');
    
    console.log('=== AI 호출 후 필드 ===');
    const fieldsAfter = await page.$$eval('[data-testid^="field-item-"]', els =>
      els.map(el => el.textContent?.trim().slice(0, 200))
    );
    fieldsAfter.forEach((f, i) => console.log(i+1, '.', f));
  } else {
    console.log('AI 버튼 없음/비활성');
  }
  
  await browser.close();
})();
