const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  let aiResponseBody = null;
  page.on('response', async resp => {
    if (resp.url().includes('/api/ai/recommend')) {
      try { aiResponseBody = await resp.json(); } catch(e) { aiResponseBody = await resp.text(); }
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
  
  console.log('=== 업로드 후 필드 ===');
  const fields1 = await page.$$eval('[data-testid^="field-item-"]', els =>
    els.map(el => el.getAttribute('data-testid'))
  );
  console.log('필드 IDs:', fields1);
  console.log('');
  
  // 첫 번째 필드 클릭 → expand
  if (fields1.length > 0) {
    const firstFieldId = fields1[0];
    const expandedId = `field-expanded-${firstFieldId.replace('field-item-', '')}`;
    console.log('필드 클릭:', firstFieldId);
    await page.click(`[data-testid="${firstFieldId}"]`);
    await page.waitForTimeout(1500);
    
    console.log('=== 필드 expanded ===');
    const expandedEl = await page.$eval(`[data-testid="${expandedId}"]`, el => el.textContent?.trim().slice(0, 500));
    console.log(expandedEl);
    console.log('');
  }
  
  // AI 버튼 클릭
  const aiBtn = await page.$('[data-testid="btn-ai-call"]');
  if (aiBtn && !await aiBtn.isDisabled()) {
    console.log('AI 버튼 클릭');
    await aiBtn.click();
    await page.waitForTimeout(10000);
    
    console.log('');
    console.log('=== AI 응답 ===');
    console.log(JSON.stringify(aiResponseBody, null, 2).slice(0, 1500));
    console.log('');
    
    // expand된 필드 다시 확인 (AI 호출 후에도 data-testid는 field-expanded-{id})
    if (fields1.length > 0) {
      const firstFieldId = fields1[0];
      const expandedId = `field-expanded-${firstFieldId.replace('field-item-', '')}`;
      const after = await page.$eval(`[data-testid="${expandedId}"]`, el => el.textContent?.trim().slice(0, 800));
      console.log('=== 필드 expanded + AI 후 ===');
      console.log(after);
      console.log('');
      
      const chips = await page.$$eval('[data-testid^="suggestion-chip-"]', els =>
        els.map(el => el.getAttribute('data-testid'))
      );
      console.log('=== suggestion 칩 ===');
      chips.forEach(c => console.log(c));
    }
  } else {
    console.log('AI 버튼 없음/비활성');
  }
  
  await browser.close();
})();
