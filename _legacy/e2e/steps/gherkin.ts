/**
 * Gherkin 스타일 스텝 함수 템플릿
 * Playwright test() + expect 기반으로 Given/When/Then 흐름을 구조화.
 * 피처 파일(feature)은 기획/문서용, 실제 테스트 실행은 이 스텝을 부르는 test 파일.
 *
 * 사용법:
 *   import { Given, When, Then } from './gherkin';
 *   test('시나리오 이름', async ({ page }) => {
 *     Given('사용자가 홈 화면에 접속한다', async () => { ... });
 *     When('파일 선택 버튼을 클릭한다', async () => { ... });
 *     Then('파일 목록이 표시된다', async () => { ... });
 *   });
 */

import { test as base, expect as baseExpect, Page, Locator } from '@playwright/test';

// Playwright test + expect 재사용 — 각 테스트 파일에서 import 한 것과 동일해야 함
// 여기서는 헬퍼만 제공. 실제 assert는 호출 측에서 `expect()` 사용.

type StepFn = (page: Page) => Promise<void>;

/**
 * Given — 전제 조건
 */
export function Given(step: string, fn: StepFn) {
  return fn;
}

/**
 * When — 사용자 행동
 */
export function When(step: string, fn: StepFn) {
  return fn;
}

/**
 * Then — 기대 결과
 */
export function Then(step: string, fn: StepFn) {
  return fn;
}

/**
 * 편의: 페이지 요소 locator 헬퍼
 */
export function locate(page: Page, selector: string): Locator {
  return page.locator(selector);
}

/**
 * 편의: data-testid로 locator
 */
export function byTestId(page: Page, id: string): Locator {
  return page.getByTestId(id);
}

/**
 * 편의: 텍스트로 locator
 */
export function byText(page: Page, text: RegExp | string): Locator {
  return page.getByText(text);
}

/**
 * 편의: role + name으로 locator
 */
export function byRole(page: Page, role: string, options?: { name?: string | RegExp }): Locator {
  return page.getByRole(role, options);
}
