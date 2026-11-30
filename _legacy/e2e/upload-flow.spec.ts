import { test, expect } from '@playwright/test';
import { Given, When, Then, byTestId, byRole, byText, locate } from './steps/gherkin';

/**
 * 양식 업로드 E2E 테스트 (Gherkin 스타일)
 * 피처 파일: e2e/features/upload-flow.feature
 */

test.describe('양식 업로드', () => {
  test('파일 업로드 버튼이 표시된다', async ({ page }) => {
    await Given('사용자가 홈 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await Then('파일 업로드 영역이 표시된다', async () => {
      await expect(byTestId(page, 'dropzone')).toBeVisible();
    });
  });

  test('HWPX 파일을 업로드하면 파일 목록과 문서 뷰어가 표시된다', async ({ page }) => {
    await Given('사용자가 홈 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await When('유효한 HWPX 파일을 업로드한다', async () => {
      const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
      const fileInput = locate(page, 'input[type="file"]');
      await fileInput.setInputFiles(testFile);
      await page.waitForTimeout(3000);
    });

    await Then('파일 목록에 파일명이 표시된다', async () => {
      await expect(byTestId(page, 'file-sidebar')).toBeVisible();
      const fileItems = page.locator('[data-testid^="file-item-"]');
      await expect(fileItems.count()).toBeGreaterThanOrEqual(1);
    });

    await Then('문서 뷰어에 문서 내용이 렌더링된다', async () => {
      await expect(byTestId(page, 'document-viewer')).toBeVisible();
      await expect(byTestId(page, 'doc-file-name')).toBeVisible();
    });
  });

  test('두 파일을 연속 업로드하면 파일 목록에 둘 다 표시된다', async ({ page }) => {
    await Given('사용자가 홈 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await When('첫 번째 HWPX 파일을 업로드한다', async () => {
      const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
      await locate(page, 'input[type="file"]').setInputFiles(testFile);
      await page.waitForTimeout(3000);
    });

    await When('두 번째 HWPX 파일을 업로드한다', async () => {
      const testFile = require('path').resolve(__dirname, '../../..', 'data/test/02_프로그램지원신청_SUMTECH.hwpx');
      await locate(page, 'input[type="file"]').setInputFiles(testFile);
      await page.waitForTimeout(3000);
    });

    await Then('파일 목록에 두 파일이 모두 표시된다', async () => {
      const fileItems = page.locator('[data-testid^="file-item-"]');
      await expect(fileItems.count()).toBeGreaterThanOrEqual(2);
    });
  });

  test('업로드한 양식의 필드가 정답 데이터와 일치한다', async ({ page }) => {
    await Given('사용자가 홈 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await When('HWPX 파일을 업로드하고 파싱 결과를 기다린다', async () => {
      const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
      await locate(page, 'input[type="file"]').setInputFiles(testFile);
      await page.waitForTimeout(3000);
      await page.waitForSelector('[data-testid^="field-panel-"]', { timeout: 10000 });
    });

    await Then('파싱된 필드명이 정답 데이터와 일치한다', async () => {
      const answerPath = require('path').resolve(__dirname, '../../..', 'data/answer/01_출장소메신청_SUMTECH.answer.json');
      const answer = require('fs').readFileSync(answerPath, 'utf8');
      const answerData = JSON.parse(answer);
      const expectedNames: string[] = answerData.fields.map((f: { name: string }) => f.name);

      // 화면에 표시된 필드명 수집
      const fieldPanels = page.locator('[data-testid^="field-panel-"]');
      const actualNames = await fieldPanels.allTextContents();
      const actualNameList = actualNames.map(text => text.split('\n')[0].trim());

      // 정답에 있는 모든 필드명이 화면에 표시되는지 확인
      for (const expected of expectedNames) {
        expect(actualNameList.some(name => name.includes(expected) || expected.includes(name))).toBe(true);
      }
    });
  });
});
