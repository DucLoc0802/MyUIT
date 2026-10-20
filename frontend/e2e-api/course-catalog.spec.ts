import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('curated catalog searches, contextual filters, details and recovery without documents or writes', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử danh mục');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`catalog-browser-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  const writes: string[] = [];
  page.on('request', (r) => {
    if (
      r.url().includes('/api/v1/') &&
      !['GET', 'HEAD', 'OPTIONS'].includes(r.method())
    )
      writes.push(r.method());
  });
  await page.goto('/courses');
  await expect(page.getByRole('status')).toContainText('23 môn học phù hợp');
  await expect(page.locator('.catalog-list > li')).toHaveCount(20);
  await expect(
    page.getByText(/đề cương|PDF|Google Drive|tải xuống/i),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Trang sau', exact: true }).click();
  await expect(page.locator('.catalog-list > li')).toHaveCount(3);
  await page.getByRole('button', { name: 'Đặt lại bộ lọc' }).click();
  await expect(
    page.getByRole('button', { name: 'Tự chọn', exact: true }),
  ).toBeDisabled();
  await page
    .getByRole('combobox', { name: 'Ngành học', exact: true })
    .selectOption('Ngành kiểm thử A');
  await page.getByLabel('Chương trình đào tạo').selectOption('test-a');
  await page.getByRole('button', { name: 'Tự chọn', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'Không tìm thấy môn học',
  );
  await page.getByLabel('Chương trình đào tạo').selectOption('test-b');
  await page.getByRole('button', { name: 'Tự chọn', exact: true }).click();
  await page.getByLabel('Nhóm kiến thức').selectOption('Nhóm thử nghiệm');
  await expect(page).toHaveURL(/knowledgeGroup=/);
  await expect(page.getByRole('status')).toContainText('1 môn học phù hợp');
  await expect(page.locator('.catalog-list > li')).toHaveCount(1);
  await expect(page.locator('.catalog-classification')).toHaveText('Tự chọn');
  await page.screenshot({
    path: testInfo.outputPath('catalog-filtered.png'),
    fullPage: true,
    style: '.skip-link { visibility: hidden !important; }',
  });
  await page.getByRole('button', { name: 'Đặt lại bộ lọc' }).click();
  await page.getByRole('searchbox').fill('XU LY DU LIEU');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(page.locator('.catalog-list > li')).toHaveCount(1);
  await page.getByRole('link', { name: /TEST100/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Giới thiệu môn học' }),
  ).toBeVisible();
  await expect(page.locator('.catalog-description')).toContainText(
    'Mô tả tổng hợp',
  );
  await expect(page.getByRole('main')).toContainText('3 tín chỉ');
  await page.getByLabel('Chương trình đào tạo').selectOption('test-a');
  await expect(page.getByRole('main')).toContainText('Bắt buộc');
  await expect(page.getByRole('main')).toContainText('TEST101');
  await expect(page.getByRole('main')).toContainText(
    'Đã xác minh: không có yêu cầu',
  );
  await expect(page.getByRole('main')).toContainText('Chưa được xác minh');
  await expect(
    page.getByText(/đề cương|PDF|Google Drive|tải xuống/i),
  ).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath('catalog-detail.png'),
    fullPage: true,
  });
  await page.getByRole('link', { name: 'Về danh mục môn học' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('XU LY DU LIEU');
  await page.getByRole('searchbox').fill('TEST100.R11.1');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'Không tìm thấy môn học',
  );
  await page.goto('/courses/TEST101');
  await expect(page.locator('.catalog-description')).toHaveText(
    'Chưa có mô tả cho môn học này.',
  );
  await expect(page.getByRole('main')).toContainText('Chưa có thông tin');
  await page.goto('/courses/NO-SUCH-COURSE');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Không tìm thấy môn học',
  );
  const catalogRequest = /\/api\/v1\/courses(?:\?|$)/;
  await page.route(catalogRequest, (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  );
  await page.goto('/courses');
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'Máy chủ tạm thời chưa sẵn sàng' }),
  ).toBeVisible();
  await page.unroute(catalogRequest);
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('23 môn học phù hợp');
  await page.screenshot({
    path: testInfo.outputPath('catalog-list.png'),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});
