import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
async function registerAndImport(page: Page) {
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Công cụ mã lớp');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`codes-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)')
    .setInputFiles(
      fileURLToPath(
        new URL(
          '../../contracts/fixtures/section-groups.sample.xlsx',
          import.meta.url,
        ),
      ),
    );
  await dialog.getByLabel('Tôi đã xem quy ước').check();
  await dialog
    .getByRole('button', { name: 'Đọc tệp Excel', exact: true })
    .click();
  await expect(dialog).toBeHidden();
}
test('code tools preview exact matches before replacing drafts, copy current plan/script and never execute pasted text', async ({
  page,
  context,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await registerAndImport(page);
  const tools = page.getByRole('button', {
    name: 'Mã lớp & Script ĐKHP',
    exact: true,
  });
  await tools.click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('button', { name: 'Sao chép mã lớp', exact: true }),
  ).toBeDisabled();
  await dialog
    .getByLabel('Nhập danh sách mã lớp')
    .fill(
      ' PAIR001.R11,\n PAIR001.R11.1,PAIR001.R11,UNKNOWN.R11,globalThis.__myuitInjected=true',
    );
  await dialog
    .getByRole('button', { name: 'Áp dụng danh sách', exact: true })
    .click();
  await expect(
    dialog.getByRole('region', { name: 'Xem trước danh sách mã lớp' }),
  ).toContainText('Tìm thấy 2 lớp');
  await expect(dialog).toContainText(
    'Không tìm thấy: UNKNOWN.R11, globalThis.__myuitInjected=true',
  );
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 0 lớp');
  expect(
    await page.evaluate(() => Object.hasOwn(window, '__myuitInjected')),
  ).toBe(false);
  await dialog
    .getByRole('button', { name: 'Dùng 2 lớp cho bản nháp', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 2 lớp');
  await tools.click();
  const exact = 'PAIR001.R11,PAIR001.R11.1';
  await expect(dialog.getByLabel('Mã lớp đang chọn')).toHaveValue(exact);
  await dialog
    .getByRole('button', { name: 'Sao chép mã lớp', exact: true })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(exact);
  await expect(
    page.getByText('Đã sao chép 2 mã lớp.', { exact: true }),
  ).toBeVisible();
  await dialog.getByRole('tab', { name: 'Script ĐKHP', exact: true }).click();
  const script = await dialog
    .getByLabel('Script hỗ trợ chọn checkbox')
    .inputValue();
  expect(script).toContain('var monDangKy = "PAIR001.R11\\nPAIR001.R11.1";');
  await dialog
    .getByRole('button', { name: 'Sao chép Script ĐKHP', exact: true })
    .click();
  await expect(
    page.getByText('Đã sao chép Script ĐKHP.', { exact: true }),
  ).toBeVisible();
  expect(
    (await page.evaluate(() => navigator.clipboard.readText())).replace(
      /\r\n/g,
      '\n',
    ),
  ).toBe(script);
  await expect(dialog).toContainText('chưa được xác minh với UIT Portal');
  await page.screenshot({
    path: testInfo.outputPath('code-tools-script.png'),
    fullPage: true,
  });
  // Execute only in a controlled test document, never in the application or on the portal.
  const sandbox = await context.newPage();
  await sandbox.setContent(
    '<table><tr><td>PAIR001.R11</td><td><input type="checkbox" checked onclick="window.alreadyClicked=true"></td></tr><tr><td>PAIR001.R11.1</td><td><input type="checkbox"></td></tr><tr><td>PAIR001.R110.1</td><td><input type="checkbox"></td></tr></table>',
  );
  await sandbox.evaluate(script);
  await sandbox.evaluate(script);
  await expect(sandbox.locator('input').nth(0)).toBeChecked();
  await expect(sandbox.locator('input').nth(1)).toBeChecked();
  await expect(sandbox.locator('input').nth(2)).not.toBeChecked();
  expect(
    await sandbox.evaluate(() => Object.hasOwn(window, 'alreadyClicked')),
  ).toBe(false);
  await sandbox.close();
  await dialog.getByRole('tab', { name: 'Mã lớp', exact: true }).click();
  await dialog
    .getByLabel('Nhập danh sách mã lớp')
    .fill('PAIR001.R11,PAIR001.R12.1');
  await dialog
    .getByRole('button', { name: 'Áp dụng danh sách', exact: true })
    .click();
  await expect(dialog).toContainText('không thuộc nhóm lý thuyết');
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 2 lớp');
  await dialog.getByLabel('Nhập danh sách mã lớp').fill('PAIR001.R11');
  await dialog
    .getByRole('button', { name: 'Áp dụng danh sách', exact: true })
    .click();
  await expect(dialog).toContainText(
    'Vui lòng chọn một lớp thực hành thuộc nhóm PAIR001.R11',
  );
  await page.screenshot({
    path: testInfo.outputPath('code-tools-preview.png'),
    fullPage: true,
  });
  await dialog
    .getByRole('button', {
      name: 'Thay lựa chọn hiện tại bằng 1 lớp',
      exact: true,
    })
    .click();
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 1 lớp');
  await page
    .getByLabel('Tên kế hoạch', { exact: true })
    .fill('Phương án học kỳ');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(
    dialog.getByRole('checkbox', { name: 'Chọn tất cả', exact: true }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole('button', {
      name: 'Xác nhận lớp đã đăng ký',
      exact: true,
    }),
  ).toBeDisabled();
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: /Phương án đã lưu/ }).click();
  await page
    .getByRole('button', { name: 'Mở phương án Phương án học kỳ', exact: true })
    .click();
  await tools.click();
  await expect(dialog.getByLabel('Mã lớp đang chọn')).toHaveValue(
    'PAIR001.R11',
  );
  const events = await page.evaluate(
    async () =>
      (await (
        await fetch('/api/v1/events?from=2026-09-01&to=2026-10-31')
      ).json()) as { items: unknown[] },
  );
  expect(events.items).toHaveLength(0);
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
