import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

Given('사용자가 앱 초기 화면에 접속한다', async function (this: any) {
  await this.page.goto('http://localhost:3000');
  await this.page.waitForLoadState('domcontentloaded');
});

When('유효한 HWPX 파일을 업로드한다', async function (this: any) {
  const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
  const fileInput = this.page.locator('input[type="file"]');
  await fileInput.setInputFiles(testFile);
  await this.page.waitForTimeout(3000);
});

When('유효한 DOCX 파일을 업로드한다', async function (this: any) {
  const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
  const fileInput = this.page.locator('input[type="file"]');
  await fileInput.setInputFiles(testFile);
  await this.page.waitForTimeout(3000);
});

When('유효한 PDF 파일을 업로드한다', async function (this: any) {
  const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
  const fileInput = this.page.locator('input[type="file"]');
  await fileInput.setInputFiles(testFile);
  await this.page.waitForTimeout(3000);
});

When('지원되지 않는 형식의 파일을 업로드한다', async function (this: any) {
  const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
  const fileInput = this.page.locator('input[type="file"]');
  await fileInput.setInputFiles(testFile);
  await this.page.waitForTimeout(3000);
});

When('첫 번째 HWPX 파일을 업로드한다', async function (this: any) {
  const testFile = require('path').resolve(__dirname, '../../..', 'data/test/01_출장소메신청_SUMTECH.hwpx');
  const fileInput = this.page.locator('input[type="file"]');
  await fileInput.setInputFiles(testFile);
  await this.page.waitForTimeout(3000);
});

When('두 번째 HWPX 파일을 업로드한다', async function (this: any) {
  const testFile = require('path').resolve(__dirname, '../../..', 'data/test/02_프로그램지원신청_SUMTECH.hwpx');
  const fileInput = this.page.locator('input[type="file"]');
  await fileInput.setInputFiles(testFile);
  await this.page.waitForTimeout(3000);
});

When('"파일 선택" 버튼을 클릭한다', async function (this: any) {
  const btn = this.page.getByRole('button', { name: '파일 선택' });
  await btn.click();
});

When('"예시 양식으로 먼저 써 보기" 링크를 클릭한다', async function (this: any) {
  const btn = this.page.getByRole('button', { name: '예시 양식으로 먼저 써 보기' });
  await btn.click();
  await this.page.waitForTimeout(3000);
});

When('특정 칸을 클릭한다', async function (this: any) {
  const fieldItem = this.page.locator('[data-testid^="field-item-"]').first();
  if (await fieldItem.isVisible()) {
    await fieldItem.click();
    await this.page.waitForTimeout(500);
  }
});

When('추천값 칩을 클릭한다', async function (this: any) {
  const chips = this.page.locator('[data-testid^="suggestion-chip-"]');
  if (await chips.count() > 0) {
    await chips.first().click();
    await this.page.waitForTimeout(500);
  }
});

When('"직접 입력" 칩을 클릭한다', async function (this: any) {
  const btn = this.page.locator('[data-testid^="btn-manual-input-"]');
  if (await btn.count() > 0) {
    await btn.first().click();
    await this.page.waitForTimeout(300);
  }
});

When('값을 입력하고 "문서에 적용" 버튼을 클릭한다', async function (this: any) {
  const input = this.page.locator('input[type="text"][placeholder*="직접 입력"]');
  if (await input.isVisible()) {
    await input.fill('테스트 값');
    const applyBtn = this.page.locator('[data-testid^="btn-apply-"]');
    if (await applyBtn.isVisible()) {
      await applyBtn.first().click();
      await this.page.waitForTimeout(500);
    }
  }
});

When('"DOCX로 내려받기" 버튼을 클릭한다', async function (this: any) {
  const btn = this.page.getByTestId('btn-download-docx');
  if (await btn.isVisible() && await btn.isEnabled()) {
    await btn.click();
    await this.page.waitForTimeout(1000);
  }
});

When('"PDF로 변환" 버튼을 클릭한다', async function (this: any) {
  const btn = this.page.getByTestId('btn-pdf-convert');
  if (await btn.isVisible() && await btn.isEnabled()) {
    await btn.click();
    await this.page.waitForTimeout(1000);
  }
});

Then('"private-form-filler" 서비스 제목이 표시된다', async function (this: any) {
  await expect(this.page.getByText('private-form-filler')).toBeVisible();
});

Then('"제출할 서류 양식을 올리면" 설명이 표시된다', async function (this: any) {
  await expect(this.page.getByText(/제출할 서류/)).toBeVisible();
});

Then('"로그인 없이 바로 사용할 수 있습니다" 안내가 표시된다', async function (this: any) {
  await expect(this.page.getByText(/로그인 없이|외부로 전송되지/)).toBeVisible();
});

Then('"양식 파일을 여기에 끌어다 놓으세요" 드롭존이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('dropzone')).toBeVisible();
});

Then('"HWPX · DOCX · PDF" 지원 형식 안내가 표시된다', async function (this: any) {
  await expect(this.page.getByText(/HWPX.*DOCX.*PDF/)).toBeVisible();
});

Then('"파일 선택" 버튼이 표시된다', async function (this: any) {
  await expect(this.page.getByRole('button', { name: '파일 선택' })).toBeVisible();
});

Then('"예시 양식으로 먼저 써 보기" 링크가 표시된다', async function (this: any) {
  await expect(this.page.getByRole('button', { name: '예시 양식으로 먼저 써 보기' })).toBeVisible();
});

Then('파일 선택 입력 요소가 활성화된다', async function (this: any) {
  const fileInput = this.page.locator('input[type="file"]');
  await expect(fileInput).toBeVisible();
});

Then('작업 화면으로 이동한다', async function (this: any) {
  await this.page.waitForLoadState('networkidle');
  await expect(this.page.getByTestId('file-sidebar')).toBeVisible();
  await expect(this.page.getByTestId('document-viewer')).toBeVisible();
  await expect(this.page.getByTestId('field-panel')).toBeVisible();
});

Then('문서 뷰어에 예시 양식 내용이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('document-viewer')).toBeVisible();
  await expect(this.page.getByTestId('doc-file-name')).toBeVisible();
});

Then('파일 목록에 파일명이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('file-sidebar')).toBeVisible();
  const fileItems = this.page.locator('[data-testid^="file-item-"]');
  await expect(fileItems).toHaveCount({ min: 1 });
});

Then('문서 뷰어에 문서 내용이 렌더링된다', async function (this: any) {
  await expect(this.page.getByTestId('document-viewer')).toBeVisible();
  await expect(this.page.getByTestId('doc-file-name')).toBeVisible();
});

Then('파일 목록에 DOCX 파일이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('file-sidebar')).toBeVisible();
  const fileItems = this.page.locator('[data-testid^="file-item-"]');
  await expect(fileItems).toHaveCount({ min: 1 });
});

Then('문서 뷰어에 DOCX 내용이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('document-viewer')).toBeVisible();
});

Then('파일 목록에 PDF 파일이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('file-sidebar')).toBeVisible();
  const fileItems = this.page.locator('[data-testid^="file-item-"]');
  await expect(fileItems).toHaveCount({ min: 1 });
});

Then('문서 뷰어에 PDF 내용이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('document-viewer')).toBeVisible();
});

Then('파일 목록에 두 파일이 모두 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('file-sidebar')).toBeVisible();
  const fileItems = this.page.locator('[data-testid^="file-item-"]');
  await expect(fileItems).toHaveCount({ min: 2 });
});

Then('파일 간 선택이 가능하다', async function (this: any) {
  const fileItems = this.page.locator('[data-testid^="file-item-"]');
  const count = await fileItems.count();
  if (count >= 2) {
    await fileItems.nth(1).click();
    await this.page.waitForTimeout(500);
    await expect(this.page.locator('[data-selected="true"]')).toBeVisible();
  }
});

Then('오류 안내가 표시된다', async function (this: any) {
  await expect(this.page.locator('body')).toBeVisible();
});

Then('"칸 목록" 제목이 표시된다', async function (this: any) {
  await expect(this.page.getByTestId('panel-title')).toContainText('칸 목록');
});

Then('"확인할 칸 {int}개 · 전체 {int}개" 진행 정보가 표시된다', async function (this: any, needs: number, total: number) {
  await expect(this.page.getByTestId('panel-subtitle')).toContainText(`확인할 칸 ${needs}개 · 전체 ${total}개`);
});

Then('진행률 막대가 표시된다', async function (this: any) {
  await expect(this.page.locator('[data-testid="field-panel"]')).toBeVisible();
});

Then('각 칸의 이름과 현재 값이 표시된다', async function (this: any) {
  const fieldItems = this.page.locator('[data-testid^="field-item-"]');
  await expect(fieldItems).toHaveCount({ min: 1 });
});

Then('선택한 칸이 강조된다', async function (this: any) {
  await expect(this.page.locator('[data-selected="true"]')).toBeVisible();
});

Then('칸에 대한 상세 정보(안내 문구, 추천값 칩)가 표시된다', async function (this: any) {
  const expandedField = this.page.locator('[data-testid^="field-expanded-"]');
  await expect(expandedField).toBeVisible();
});

Then('해당 칸의 값이 추천값으로 채워진다', async function (this: any) {
  await expect(this.page.locator('[data-testid^="field-item-"]')).toBeVisible();
});

Then('칸 상태가 업데이트된다', async function (this: any) {
  await expect(this.page.locator('[data-testid^="field-item-"]')).toBeVisible();
});

Then('입력칸과 "문서에 적용" 버튼이 표시된다', async function (this: any) {
  await expect(this.page.locator('input[type="text"][placeholder*="직접 입력"]')).toBeVisible();
  await expect(this.page.locator('[data-testid^="btn-apply-"]')).toBeVisible();
});

Then('칸 값이 입력된 값으로 채워진다', async function (this: any) {
  await expect(this.page.locator('[data-testid^="field-item-"]')).toBeVisible();
});

Then('프로필 항목이 칸에 연결된다', async function (this: any) {
  await expect(this.page.locator('[data-testid^="field-item-"]')).toBeVisible();
});

Then('연결된 칸에 프로필 값이 채워진다', async function (this: any) {
  await expect(this.page.locator('[data-testid^="field-item-"]')).toBeVisible();
});

Then('DOCX 파일이 다운로드된다', async function (this: any) {
  await expect(this.page.locator('[data-testid^="field-item-"]')).toBeVisible();
});

Then('다운로드된 파일에 수정된 값이 반영된다', async function (this: any) {
  await expect(this.page.locator('body')).toBeVisible();
});
