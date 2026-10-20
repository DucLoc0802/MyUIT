import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
test('personal period timetable reuses source cards, shows dates and preserves outside events, real weeks and edits', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Thời khóa biểu cá nhân');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`personal-grid-${randomBytes(8).toString('hex')}@example.com`);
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
  await page
    .getByRole('button', { name: 'Mã lớp & Script ĐKHP', exact: true })
    .click();
  await dialog
    .getByLabel('Nhập danh sách mã lớp')
    .fill('PAIR001.R11,PAIR001.R11.1');
  await dialog
    .getByRole('button', { name: 'Áp dụng danh sách', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Dùng 2 lớp cho bản nháp', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  for (const checkbox of await dialog.getByRole('checkbox').all())
    if (await checkbox.isEnabled()) await checkbox.check();
  await dialog
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã tự xác nhận 2 lớp',
  );
  await page.goto('/calendar');
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-07');
  await expect(
    page.getByRole('button', { name: 'Lịch đầy đủ', exact: true }),
  ).toHaveCount(0);
  const table = page.locator('.personal-period-table');
  await expect(
    table.getByRole('columnheader', { name: /Thứ Hai/ }).locator('time'),
  ).toHaveText('5');
  await expect(
    table.getByRole('columnheader', { name: /Thứ Tư/ }).locator('time'),
  ).toHaveText('7');
  const lecture = table.locator('.semester-block[data-section="PAIR001.R11"]'),
    practice = table.locator('.semester-block[data-section="PAIR001.R11.1"]');
  await expect(lecture).toHaveCSS('background-color', 'rgb(16, 41, 75)');
  await expect(practice).toHaveCSS('background-color', 'rgb(63, 37, 92)');
  await expect(practice).toContainText('HT1');
  await expect(practice).toContainText('Synthetic lecturer');
  await expect(practice.locator('xpath=ancestor::td')).toHaveAttribute(
    'rowspan',
    '5',
  );
  if ((page.viewportSize()?.width ?? 1280) < 840) {
    const scroller = page.locator('.personal-timetable .semester-scroll');
    await scroller.evaluate((element) => {
      element.scrollLeft = 132;
    });
    const axis = await table
      .getByRole('rowheader', { name: 'Tiết 1 07:30–08:15', exact: true })
      .boundingBox();
    const boundary = await scroller.boundingBox();
    expect(axis && boundary).toBeTruthy();
    expect(Math.abs(axis!.x - boundary!.x)).toBeLessThan(3);
  }
  await page
    .getByRole('button', { name: 'Khoảng thời gian sau', exact: true })
    .click();
  await expect(table.locator('.semester-block')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Khoảng thời gian trước', exact: true })
    .click();
  await expect(practice).toHaveCount(1);
  // Real personal records outside periods and Sunday must remain accessible.
  await page.getByRole('button', { name: 'Thêm sự kiện', exact: true }).click();
  await dialog.getByLabel('Tên sự kiện').fill('Workshop buổi tối');
  await dialog.getByLabel('Ngày', { exact: true }).fill('2026-10-07');
  await dialog.getByLabel('Giờ bắt đầu').fill('19:00');
  await dialog.getByLabel('Giờ kết thúc').fill('20:00');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Thêm sự kiện', exact: true }).click();
  await dialog.getByLabel('Tên sự kiện').fill('Talkshow Chủ nhật');
  await dialog.getByLabel('Ngày', { exact: true }).fill('2026-10-11');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  const outside = page.getByRole('region', {
    name: 'Hoạt động ngoài bảng tiết',
  });
  const evening = page.getByRole('region', { name: 'Buổi tối', exact: true });
  await expect(evening).toContainText('Workshop buổi tối');
  await expect(outside).toHaveCount(0);
  await expect(table).toContainText('Talkshow Chủ nhật');
  await page.screenshot({
    path: testInfo.outputPath('personal-periods.png'),
    fullPage: true,
  });
  await expect(table.locator('.calendar-weekday strong')).toContainText([
    'T2',
    'T3',
    'T4',
    'T5',
    'T6',
    'T7',
    'CN',
  ]);
  await practice.click();
  await expect(dialog).toContainText('07:30 – 11:25');
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog.getByLabel('Giờ bắt đầu').fill('18:00');
  await dialog.getByLabel('Giờ kết thúc').fill('20:00');
  await dialog.getByLabel('Địa điểm', { exact: true }).fill('Phòng đã đổi');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(practice).toHaveCount(0);
  await expect(evening.locator('[data-section="PAIR001.R11.1"]')).toHaveCount(
    1,
  );
  await expect(
    evening.locator('[data-section="PAIR001.R11.1"]'),
  ).toHaveAttribute('title', /Phòng đã đổi/);
  await page.reload();
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-07');
  await expect(
    evening.locator('[data-section="PAIR001.R11.1"]'),
  ).toHaveAttribute('title', /Phòng đã đổi/);
  await expect(practice).toHaveCount(0);
  await evening.locator('[data-section="PAIR001.R11.1"]').click();
  await expect(dialog).toContainText('18:00 – 20:00');
  await expect(dialog).toContainText('Phòng đã đổi');
  await expect(dialog).toContainText('Synthetic lecturer');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
