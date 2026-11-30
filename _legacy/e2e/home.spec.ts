import { test, expect } from '@playwright/test';
import { Given, When, Then, byTestId, byRole, byText, locate } from './steps/gherkin';

/**
 * 홈 페이지 E2E 테스트 (Gherkin 스타일)
 * 피처 파일: e2e/features/home.feature
 */

test.describe('홈 페이지', () => {
  test('서비스 제목과 설명이 표시된다', async ({ page }) => {
    await Given('사용자가 앱 초기 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await Then('서비스 제목과 설명이 표시된다', async () => {
      await expect(page.getByText('private-form-filler')).toBeVisible();
      await expect(page.getByText(/제출할 서류/)).toBeVisible();
      await expect(page.getByText(/로그인 없이|외부로 전송되지/)).toBeVisible();
    });
  });

  test('페이지가 정상적으로 로딩된다 (HTTP 200)', async ({ page }) => {
    const response = await page.goto('/');
    await Then('페이지가 정상적으로 로딩된다', async () => {
      expect(response?.status()).toBe(200);
    });
  });

  test('파일 업로드 영역이 표시된다', async ({ page }) => {
    await Given('사용자가 홈 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await Then('파일 업로드 영역이 표시된다', async () => {
      await expect(byTestId(page, 'dropzone')).toBeVisible();
      await expect(byText(page, /HWPX.*DOCX.*PDF/)).toBeVisible();
      await expect(byRole(page, 'button', { name: '파일 선택' })).toBeVisible();
      await expect(byRole(page, 'button', { name: '예시 양식으로 먼저 써 보기' })).toBeVisible();
    });
  });

  test('파일 선택 클릭 시 파일 선택 다이얼로그가 열린다', async ({ page }) => {
    await Given('사용자가 홈 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await When('파일 선택 버튼을 클릭한다', async () => {
      await page.getByRole('button', { name: '파일 선택' }).click();
    });

    await Then('파일 선택 입력 요소가 활성화된다', async () => {
      await expect(locate(page, 'input[type="file"]')).toBeVisible();
    });
  });

  test('예시 양식 버튼 클릭 시 작업 화면으로 이동한다', async ({ page }) => {
    await Given('사용자가 홈 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
    });

    await When('예시 양식으로 먼저 써 보기 버튼을 클릭한다', async () => {
      await page.getByRole('button', { name: '예시 양식으로 먼저 써 보기' }).click();
      await page.waitForTimeout(3000);
    });

    await Then('작업 화면으로 이동한다', async () => {
      await expect(byTestId(page, 'file-sidebar')).toBeVisible();
      await expect(byTestId(page, 'document-viewer')).toBeVisible();
      await expect(byTestId(page, 'field-panel')).toBeVisible();
    });
  });
});
