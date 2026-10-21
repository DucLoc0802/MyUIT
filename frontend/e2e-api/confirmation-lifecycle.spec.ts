import { selectCalendarDate } from './calendar-picker';
import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

test('confirmation lifecycle keeps drafts, protects personal events and separates cancellation from revocation', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const dialog = page.getByRole('dialog');
  const manager = page.getByRole('region', { name: 'Quản lý xác nhận' });
  async function attest() {
    await page
      .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
      .click();
    for (const checkbox of await dialog.getByRole('checkbox').all())
      if (await checkbox.isEnabled()) await checkbox.check();
    await dialog
      .getByRole('button', {
        name: 'Xác nhận lớp đã đăng ký',
        exact: true,
      })
      .click();
    await expect(dialog).toBeHidden();
  }
  async function choose(action: 'keep' | 'remove', button: string) {
    await expect(
      dialog.getByRole('button', { name: button, exact: true }),
    ).toBeDisabled();
    await dialog
      .getByRole('radio', {
        name:
          action === 'keep'
            ? 'Giữ các buổi học trong Lịch của tôi'
            : 'Gỡ các buổi học khỏi Lịch của tôi',
        exact: true,
      })
      .check();
    await dialog.getByRole('button', { name: button, exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  async function openSaved() {
    await page.goto('/registration-plans');
    await page.getByRole('button', { name: /Phương án đã lưu \(/ }).click();
    await dialog
      .getByRole('button', {
        name: 'Mở phương án Phương án học kỳ',
        exact: true,
      })
      .click();
    await expect(manager).toBeVisible();
  }
  async function deleteSaved(action: 'keep' | 'remove') {
    await page.getByRole('button', { name: /Phương án đã lưu \(/ }).click();
    await dialog
      .getByRole('button', {
        name: 'Xóa phương án Phương án học kỳ',
        exact: true,
      })
      .click();
    await choose(action, 'Xác nhận xóa phương án');
  }
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm tra xác nhận');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`lifecycle-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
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
  await expect(dialog).toBeHidden();
  await page
    .getByRole('button', { name: 'Mã lớp & Script ĐKHP', exact: true })
    .click();
  await dialog
    .getByLabel('Nhập danh sách mã lớp')
    .fill('PAIR001.R11,PAIR001.R11.1,ONLY001.R11');
  await dialog
    .getByRole('button', { name: 'Áp dụng danh sách', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Dùng 3 lớp cho bản nháp', exact: true })
    .click();
  await page
    .getByLabel('Tên kế hoạch', { exact: true })
    .fill('Phương án học kỳ');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  await attest();
  await expect(manager).toContainText('2 nhóm đang tự xác nhận');
  await manager
    .getByRole('button', {
      name: 'Hủy xác nhận nhóm lớp PAIR001.R11',
      exact: true,
    })
    .click();
  await expect(dialog).toContainText('10 lịch liên kết');
  await dialog.getByRole('button', { name: 'Quay lại', exact: true }).click();
  await expect(manager).toContainText('2 nhóm đang tự xác nhận');
  await manager
    .getByRole('button', {
      name: 'Hủy xác nhận nhóm lớp PAIR001.R11',
      exact: true,
    })
    .click();
  await expect(page.locator('.toast')).toHaveCSS('opacity', '0');
  await dialog.screenshot({
    path: testInfo.outputPath('confirmation-impact.png'),
  });
  await choose('keep', 'Xác nhận hủy');
  await expect(manager).toContainText('1 nhóm đang tự xác nhận');
  await page.goto('/calendar');
  await selectCalendarDate(page, '2026-10-07');
  const practice = page.locator(
    '.personal-period-table .semester-block[data-section="PAIR001.R11.1"]',
  );
  await expect(practice).not.toContainText('Lịch được giữ');
  await practice.click();
  await expect(dialog).toContainText('Lịch được giữ sau khi hủy xác nhận');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.screenshot({
    path: testInfo.outputPath('retained-calendar.png'),
    fullPage: true,
  });
  await openSaved();
  await attest();
  await expect(manager).toContainText('2 nhóm đang tự xác nhận');
  await page.goto('/calendar');
  await selectCalendarDate(page, '2026-10-07');
  await practice.click();
  await dialog
    .getByRole('button', { name: 'Hủy buổi học này', exact: true })
    .click();
  await expect(dialog).toContainText('không hủy xác nhận nhóm LT/TH');
  await dialog
    .getByRole('button', { name: 'Xác nhận hủy buổi học', exact: true })
    .click();
  await expect(practice).toHaveCount(0);
  await page
    .getByRole('button', {
      name: /Khôi phục buổi học PAIR001.R11.1 ngày 2026-10-07/,
    })
    .click();
  await expect(practice).toHaveCount(1);
  // Seed the unrelated personal event through the real API. Calendar creation
  // now uses a week/period editor; this test covers confirmation ownership.
  const created = await page.evaluate(async () => {
    const session = await (await fetch('/api/v1/auth/session')).json();
    return (
      await fetch('/api/v1/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': session.csrfToken,
        },
        body: JSON.stringify({
          title: 'Workshop được bảo vệ',
          date: '2026-10-07',
          start: '19:00',
          end: '20:00',
          category: 'personal',
        }),
      })
    ).status;
  });
  expect(created).toBe(201);
  await page.reload();
  await selectCalendarDate(page, '2026-10-07');
  await practice.click();
  await dialog
    .getByRole('button', {
      name: 'Gỡ lịch nhóm lớp · Phương án học kỳ',
      exact: true,
    })
    .click();
  await choose('remove', 'Xác nhận hủy');
  await expect(practice).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Buổi tối', exact: true }),
  ).toContainText('Workshop được bảo vệ');
  await openSaved();
  await expect(manager).toContainText('1 nhóm đang tự xác nhận');
  await manager
    .getByRole('button', { name: 'Reset toàn bộ xác nhận', exact: true })
    .click();
  await choose('keep', 'Xác nhận reset');
  await expect(manager).toContainText('0 nhóm đang tự xác nhận');
  await expect(
    manager.getByRole('button', {
      name: 'Reset toàn bộ xác nhận',
      exact: true,
    }),
  ).toBeDisabled();
  await deleteSaved('keep');
  // Deleting a saved plan leaves its draft available for saving again.
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(manager).toContainText('0 nhóm đang tự xác nhận');
  await attest();
  await expect(manager).toContainText('2 nhóm đang tự xác nhận');
  await deleteSaved('remove');
  await page.goto('/calendar');
  await selectCalendarDate(page, '2026-10-07');
  await expect(
    page.locator('.personal-period-table .semester-block'),
  ).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Buổi tối', exact: true }),
  ).toContainText('Workshop được bảo vệ');
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
