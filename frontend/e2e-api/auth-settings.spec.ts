import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
test('Vietnamese validation, password visibility, saved profile and expired private session', async ({
  page,
}) => {
  await page.goto('/register');
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  expect(
    await page
      .getByLabel('Tên hiển thị')
      .evaluate((element: HTMLInputElement) => element.validationMessage),
  ).toBe('Vui lòng điền thông tin này.');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử cài đặt');
  const email = `settings-${randomBytes(8).toString('hex')}@example.com`,
    password = randomBytes(24).toString('hex');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page
    .getByRole('button', { name: 'Hiện mật khẩu', exact: true })
    .click();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveAttribute(
    'type',
    'text',
  );
  await page.getByRole('button', { name: 'Ẩn mật khẩu', exact: true }).click();
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/settings');
  await page.getByLabel('Tên hiển thị').fill('Tên đã được cập nhật');
  await page.getByRole('button', { name: 'Lưu tên hiển thị' }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu cài đặt.');
  await page.reload();
  await expect(page.getByLabel('Tên hiển thị')).toHaveValue(
    'Tên đã được cập nhật',
  );
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Đăng xuất', exact: true })
    .click();
  await expect(page).toHaveURL(/login/);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill('incorrect-password-for-test');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.locator('.auth-form [role="alert"]')).toBeVisible();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.route('**/api/v1/users/me/workspace', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { message: 'Phiên đăng nhập đã hết hạn.' },
      }),
    }),
  );
  await page.goto('/academic');
  await expect(page).toHaveURL(/login/);
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
});
