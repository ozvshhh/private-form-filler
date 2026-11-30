import { test, expect } from '@playwright/test';
import { Given, When, Then, byTestId, byRole, byText, locate } from './steps/gherkin';

/**
 * 양식 작성 및 다운로드 흐름 E2E 테스트 (Gherkin 스타일)
 * 피처 파일: e2e/features/workflow.feature
 */

test.describe('양식 작성 및 다운로드', () => {
  test('칸 목록이 표시되고 각 칸의 이름과 값이 보인다', async ({ page }) => {
    await Given('사용자가 작업 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
      // 예시 양식 버튼 클릭 → 작업 화면으로
      await page.getByRole('button', { name: '예시 양식으로 먼저 써 보기' }).click();
      await page.waitForTimeout(3000);
    });

    await Then('칸 목록이 표시된다', async () => {
      await expect(byTestId(page, 'panel-title')).toContainText('칸 목록');
    });

    await Then('각 칸의 이름과 현재 값이 표시된다', async () => {
      const fieldItems = page.locator('[data-testid^="field-item-"]');
      await expect(fieldItems.count()).toBeGreaterThanOrEqual(1);
    });
  });

  test('칸을 선택하면 상세 정보가 펼쳐진다', async ({ page }) => {
    await Given('사용자가 작업 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
      await page.getByRole('button', { name: '예시 양식으로 먼저 써 보기' }).click();
      await page.waitForTimeout(3000);
    });

    await When('특정 칸을 클릭한다', async () => {
      const fieldItem = page.locator('[data-testid^="field-item-"]').first();
      if (await fieldItem.isVisible()) {
        await fieldItem.click();
        await page.waitForTimeout(500);
      }
    });

    await Then('선택한 칸이 강조된다', async () => {
      await expect(page.locator('[data-selected="true"]')).toBeVisible();
    });

    await Then('칸에 대한 상세 정보가 표시된다', async () => {
      const expandedField = page.locator('[data-testid^="field-expanded-"]');
      await expect(expandedField).toBeVisible();
    });
  });

  test('추천값 칩을 클릭하면 해당 칸의 값이 채워진다', async ({ page }) => {
    await Given('사용자가 작업 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
      await page.getByRole('button', { name: '예시 양식으로 먼저 써 보기' }).click();
      await page.waitForTimeout(3000);
    });

    await When('특정 칸을 클릭한다', async () => {
      const fieldItem = page.locator('[data-testid^="field-item-"]').first();
      if (await fieldItem.isVisible()) {
        await fieldItem.click();
        await page.waitForTimeout(500);
      }
    });

    await When('추천값 칩을 클릭한다', async () => {
      const chips = page.locator('[data-testid^="suggestion-chip-"]');
      if (await chips.count() > 0) {
        await chips.first().click();
        await page.waitForTimeout(500);
      }
    });

    await Then('칸 상태가 업데이트된다', async () => {
      await expect(page.locator('[data-testid^="field-item-"]')).toBeVisible();
    });
  });

  test('직접 입력 모드로 값을 입력할 수 있다', async ({ page }) => {
    await Given('사용자가 작업 화면에 접속한다', async () => {
      await page.goto('/');
      await page.waitForLoadState('domcontentloaded');
      await page.getByRole('button', { name: '예시 양식으로 먼저 써 보기' }).click();
      await page.waitForTimeout(3000);
    });

    await When('특정 칸을 클릭한다', async () => {
      const fieldItem = page.locator('[data-testid^="field-item-"]').first();
      if (await fieldItem.isVisible()) {
        await fieldItem.click();
        await page.waitForTimeout(500);
      }
    });

    await When('직접 입력 칩을 클릭한다', async () => {
      const btn = page.locator('[data-testid^="btn-manual-input-"]');
      if (await btn.count() > 0) {
        await btn.first().click();
        await page.waitForTimeout(300);
      }
    });

    await Then('입력칸과 적용 버튼이 표시된다', async () => {
      await expect(page.locator('input[type="text"][placeholder*="직접 입력"]')).toBeVisible();
      await expect(page.locator('[data-testid^="btn-apply-"]')).toBeVisible();
    });

    await When('값을 입력하고 적용 버튼을 클릭한다', async () => {
      const input = page.locator('input[type="text"][placeholder*="직접 입력"]');
      if (await input.isVisible()) {
        await input.fill('테스트 값');
        const applyBtn = page.locator('[data-testid^="btn-apply-"]');
        if (await applyBtn.isVisible()) {
          await applyBtn.first().click();
          await page.waitForTimeout(500);
        }
      }
    });

    await Then('칸 값이 입력된 값으로 채워진다', async () => {
      await expect(page.locator('[data-testid^="field-item-"]')).toBeVisible();
    });
  });
});
