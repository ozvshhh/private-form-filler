const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const consoleLogs = [];
  page.on('console', msg => consoleLogs.push(msg.text()));
  
  // 홈 → 파일 업로드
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
  
  console.log('=== 업로드 후 상태 ===');
  const body = await page.evaluate(() => document.body.innerText.slice(0, 1500));
  console.log(body.slice(0, 800));
  console.log('');
  
  // AI 버튼 확인
  const aiBtn = await page.$('[data-testid="btn-ai-call"]');
  if (aiBtn) {
    const isDisabled = await aiBtn.isDisabled();
    console.log('AI 버튼 존재:', true, '비활성:', isDisabled);
    
    if (!isDisabled) {
      console.log('AI 버튼 클릭');
      await aiBtn.click();
      
      // AI 로딩 대기
      await page.waitForTimeout(8000);
      
      console.log('=== AI 호출 후 상태 ===');
      const body2 = await page.evaluate(() => document.body.innerText.slice(0, 3000));
      console.log(body2);
      console.log('');
      
      // 필드 상태 (suggestedProfileKeys 채워졌는지)
      const fieldStates = await page.$$eval('[data-testid^="field-item-"]', els => 
        els.map(el => ({
          id: el.getAttribute('data-testid'),
          text: el.textContent?.trim().slice(0, 200)
        }))
      );
      console.log('=== 필드 상태 ===');
      fieldStates.forEach(f => console.log(f.id, '->', f.text));
      console.log('');
      
      // 콘솔 에러
      const errors = consoleLogs.filter(l => l.includes('Error') || l.includes('error'));
      if (errors.length > 0) {
        console.log('=== 콘솔 에러 ===');
        errors.forEach(e => console.log(e));
      } else {
        console.log('콘솔 에러 없음');
      }
    } else {
      console.log('AI 버튼 비활성 (파싱 전)');
    }
  } else {
    console.log('AI 버튼 없음 - Header에 AI 버튼 추가 필요');
  }
  
  await browser.close();
})();
