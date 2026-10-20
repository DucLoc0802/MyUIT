import { test, expect, type Page } from '@playwright/test';
async function navigate(page: Page, label: string) {
  const menu = page.getByRole('button', { name: 'Mở điều hướng' });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: label, exact: true })
    .click();
  await expect(
    page.getByRole('main').getByRole('heading', { level: 1 }),
  ).toContainText(label === 'Tổng quan' ? 'Kế hoạch hôm nay là gì?' : label);
}
test('all main routes render, navigation is responsive, no horizontal page overflow', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  for (const label of [
    'Mục tiêu học tập',
    'Lịch của tôi',
    'Tra cứu môn học',
    'Kế hoạch học tập',
    'Cài đặt',
    'Tổng quan',
  ]) {
    await navigate(page, label);
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1 }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    if (label === 'Mục tiêu học tập') {
      await page.screenshot({
        path: testInfo.outputPath('goals.png'),
        fullPage: true,
      });
    }
  }
  expect(errors).toEqual([]);
});
test('create goal, check in, write journal, remove check-in without deleting note', async ({
  page,
}) => {
  await page.goto('/goals');
  await page.getByRole('button', { name: 'Tạo mục tiêu', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên mục tiêu').fill('Mục tiêu thử nghiệm');
  await dialog.getByLabel('Mô tả').fill('Một ghi chú mục tiêu');
  await dialog
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  const card = page.locator('article').filter({
    has: page.getByRole('heading', {
      name: 'Mục tiêu thử nghiệm',
      exact: true,
    }),
  });
  await card.getByRole('button', { name: 'Điểm danh hôm nay' }).click();
  await expect(
    card.getByRole('button', { name: 'Đã học hôm nay' }),
  ).toBeVisible();
  await card
    .getByRole('button', { name: 'Ghi chú Mục tiêu thử nghiệm', exact: true })
    .click();
  await dialog
    .getByLabel('Ghi chú')
    .fill('Hôm nay đã hiểu dependency injection.');
  await dialog.getByRole('button', { name: '8', exact: true }).click();
  await dialog.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await card.getByRole('button', { name: 'Đã học hôm nay' }).click();
  await card.getByRole('link').click();
  await expect(
    page.getByRole('heading', { name: 'Mục tiêu thử nghiệm', level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText('Hôm nay đã hiểu dependency injection.', { exact: true }),
  ).toBeVisible();
  await navigate(page, 'Tổng quan');
  await navigate(page, 'Mục tiêu học tập');
  await expect(
    page.getByRole('heading', { name: 'Mục tiêu thử nghiệm', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Mục tiêu thử nghiệm', exact: true }),
  ).toHaveCount(0);
});
test('goal calendar navigates months, past date opens journal, Escape restores focus', async ({
  page,
}) => {
  await page.goto('/goals');
  const trigger = page.getByRole('button', {
    name: 'Lịch học của Chinh phục Java & Spring Boot',
    exact: true,
  });
  await trigger.click();
  await expect(
    page.getByText('Lịch học của bạn', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tháng trước', exact: true }).click();
  await page.getByRole('button', { name: 'Tháng sau', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator('.calendar-day.studied').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Bỏ điểm danh', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('edit, archive and delete goal with confirmation', async ({ page }) => {
  await page.goto('/goals/demo-reading');
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên mục tiêu').fill('Đọc sách có ghi chú');
  await dialog.getByLabel('Trạng thái').selectOption('archived');
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Đọc sách có ghi chú',
  );
  await expect(
    page.getByRole('button', { name: 'Điểm danh hôm nay' }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Xóa mục tiêu mẫu' }).click();
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Đọc sách có ghi chú',
  );
  await page.getByRole('button', { name: 'Xóa mục tiêu mẫu' }).click();
  await dialog
    .getByRole('button', { name: 'Xóa mục tiêu', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Không tìm thấy mục tiêu' }),
  ).toBeVisible();
});
test('calendar event CRUD and conflicts are explicit', async ({ page }) => {
  await page.goto('/calendar');
  await page.getByRole('button', { name: 'Thêm sự kiện', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên sự kiện').fill('Buổi học thử');
  await dialog
    .getByRole('combobox', { name: 'Từ tiết', exact: true })
    .selectOption('2');
  await dialog
    .getByRole('combobox', { name: 'Đến tiết', exact: true })
    .selectOption('3');
  await expect(dialog.getByText(/Trùng giờ/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Lưu sự kiện' }).click();
  await page
    .locator('[data-event-id]')
    .filter({ hasText: 'Buổi học thử' })
    .click();
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog.getByLabel('Tên sự kiện').fill('Buổi học đã sửa');
  await dialog.getByRole('button', { name: 'Lưu sự kiện' }).click();
  await page
    .locator('[data-event-id]')
    .filter({ hasText: 'Buổi học đã sửa' })
    .click();
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog.getByRole('button', { name: 'Xóa', exact: true }).click();
  await dialog.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(
    page.locator('[data-event-id]').filter({ hasText: 'Buổi học đã sửa' }),
  ).toHaveCount(0);
});
test('settings optional academic summary and simulated authentication are truthful', async ({
  page,
}) => {
  await page.goto('/settings');
  await page.getByLabel('Tên hiển thị').fill('Người dùng thử');
  await page.getByRole('button', { name: 'Lưu tên hiển thị' }).click();
  await navigate(page, 'Tổng quan');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await expect(
    page.getByRole('heading', { name: 'Góc nhìn học tập' }),
  ).toHaveCount(0);
  await navigate(page, 'Kế hoạch học tập');
  await expect(
    page.getByRole('button', { name: 'Phân tích tình hình học tập' }),
  ).toBeDisabled();
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Demo');
  await page.getByLabel('Email', { exact: true }).fill('demo@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('demo-password');
  await page.getByRole('button', { name: 'Thử biểu mẫu đăng ký' }).click();
  await expect(page.getByRole('status')).toContainText('chưa tạo tài khoản');
});
