import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
async function register(page: Page) {
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử trải nghiệm');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`ux-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
}
test('live past journal, independent check-in, server summary, archive and focus', async ({
  page,
}, testInfo) => {
  await register(page);
  await page.goto('/goals');
  const create = page.getByRole('button', {
    name: 'Tạo mục tiêu',
    exact: true,
  });
  await create.click();
  await page.keyboard.press('Escape');
  await expect(create).toBeFocused();
  await create.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên mục tiêu').fill('Nhật ký và lịch riêng');
  const today = await dialog.getByLabel('Ngày bắt đầu').inputValue();
  const yesterday = new Date(Date.parse(today + 'T12:00:00Z') - 86400000)
    .toISOString()
    .slice(0, 10);
  await dialog.getByLabel('Ngày bắt đầu').fill(yesterday);
  await dialog
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  const card = page.locator('article').filter({
    has: page.getByRole('heading', {
      name: 'Ghi chú và lịch riêng',
      exact: true,
    }),
  });
  await card
    .getByRole('button', { name: 'Ghi chú Nhật ký và lịch riêng', exact: true })
    .click();
  await dialog
    .getByLabel('Ghi chú')
    .fill('Ghi chú hôm nay không tự điểm danh.');
  await dialog.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(
    card.getByRole('button', { name: 'Điểm danh hôm nay' }),
  ).toBeVisible();
  await page.reload();
  const calendar = card.getByRole('button', {
    name: 'Lịch học của Nhật ký và lịch riêng',
    exact: true,
  });
  await calendar.click();
  await page.locator('.calendar-day.missed').last().click();
  await dialog.getByRole('button', { name: 'Điểm danh', exact: true }).click();
  await dialog
    .getByLabel('Ghi chú')
    .fill('Bài học của ngày trước đã được lưu.');
  await dialog.getByRole('button', { name: '7', exact: true }).click();
  await dialog.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(card.locator('.goal-stats>div').first()).toContainText('1');
  await expect(
    card.getByRole('button', { name: 'Điểm danh hôm nay' }),
  ).toBeVisible();
  await page.reload();
  await calendar.click();
  await page.locator('.calendar-day.studied').click();
  await expect(dialog.getByLabel('Ghi chú')).toHaveValue(
    'Bài học của ngày trước đã được lưu.',
  );
  await expect(
    dialog.getByRole('button', { name: '7', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: testInfo.outputPath('past-journal.png') });
  await page.keyboard.press('Escape');
  await card.getByRole('link').click();
  await expect(
    page.getByText('Ghi chú hôm nay không tự điểm danh.', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  await dialog.getByLabel('Trạng thái').selectOption('archived');
  await dialog.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(
    page.getByRole('button', { name: 'Điểm danh hôm nay' }),
  ).toBeDisabled();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Điểm danh hôm nay' }),
  ).toBeDisabled();
  const menu = page.getByRole('button', { name: 'Mở điều hướng' });
  if (await menu.isVisible()) {
    await menu.click();
    const drawer = page.getByRole('dialog', { name: 'Điều hướng MyUIT' });
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      expect(
        await drawer.evaluate((el) => el.contains(document.activeElement)),
      ).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
  }
});
test('live unified blocks, accessible overlaps, event edit persistence and recoverable refresh failure', async ({
  page,
}, testInfo) => {
  await register(page);
  await page.goto('/calendar');
  await expect(
    page.getByRole('button', { name: 'Tuần', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  for (const [title, start, end] of [
    ['Hoạt động đầu', '3', '4'],
    ['Hoạt động chồng lấn', '3', '5'],
  ] as const) {
    await page
      .getByRole('button', { name: 'Thêm sự kiện', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Tên sự kiện').fill(title);
    await dialog
      .getByRole('combobox', { name: 'Từ tiết', exact: true })
      .selectOption(start);
    await dialog
      .getByRole('combobox', { name: 'Đến tiết', exact: true })
      .selectOption(end);
    await dialog
      .getByLabel('Mô tả (không bắt buộc)', { exact: true })
      .fill('Mô tả lưu thật.');
    if (title === 'Hoạt động chồng lấn')
      await expect(dialog.getByText(/Trùng giờ với/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Lưu sự kiện' }).click();
    await expect(dialog).toHaveCount(0);
  }
  const first = page
      .locator('.personal-timetable .semester-block[data-event-id]')
      .filter({ hasText: 'Hoạt động đầu' }),
    second = page
      .locator('.personal-timetable .semester-block[data-event-id]')
      .filter({ hasText: 'Hoạt động chồng lấn' });
  await expect(second).toHaveClass(/conflicting/);
  const a = await first.boundingBox(),
    b = await second.boundingBox();
  expect(a && b).toBeTruthy();
  expect(Math.abs(b!.y - a!.y)).toBeGreaterThan(20);
  await expect(first).toContainText('09:00–10:45');
  await expect(second).toContainText('09:00–11:30');
  await page.screenshot({
    path: testInfo.outputPath('time-overlap.png'),
    fullPage: true,
  });
  await first.click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByText('Mô tả lưu thật.', { exact: true }),
  ).toBeVisible();
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog.getByLabel('Tên sự kiện').fill('Hoạt động đã sửa');
  await dialog.getByRole('button', { name: 'Lưu sự kiện' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await expect(
    page
      .locator('.personal-timetable .semester-block[data-event-id]')
      .filter({ hasText: 'Hoạt động đã sửa' }),
  ).toHaveCount(1);
  await page.getByRole('button', { name: 'Thêm sự kiện', exact: true }).click();
  await dialog.getByLabel('Tên sự kiện').fill('Lưu thành công, tải lại bị lỗi');
  let posts = 0;
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      request.url().endsWith('/api/v1/events/week')
    )
      posts++;
  });
  await page.route('**/api/v1/events?*', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  );
  await dialog.getByRole('button', { name: 'Lưu sự kiện' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Thử tải lại lịch' }),
  ).toBeVisible();
  await page.unroute('**/api/v1/events?*');
  await page.getByRole('button', { name: 'Thử tải lại lịch' }).click();
  await expect(
    page
      .locator('.personal-timetable .semester-block[data-event-id]')
      .filter({ hasText: 'Lưu thành công, tải lại bị lỗi' }),
  ).toHaveCount(1);
  expect(posts).toBe(1);
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  await expect(page.locator('.schedule-calendar.month')).toBeVisible();
  await page.getByRole('button', { name: 'Khoảng thời gian sau' }).click();
  await expect(
    page.getByText('Chưa có sự kiện trong khoảng này.', { exact: false }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('live recurring occurrence edit, restore, cancel and whole-series deletion', async ({
  page,
}) => {
  test.setTimeout(90000);
  await register(page);
  // Preserve arbitrary-time legacy recurrence coverage via the compatibility API;
  // the new creation UI intentionally creates finite period-based dates only.
  const session = await (await page.request.get('/api/v1/auth/session')).json();
  const options = await (
    await page.request.get('/api/v1/academic/options')
  ).json();
  const end = new Date(options.today + 'T12:00:00Z');
  end.setUTCDate(end.getUTCDate() + 30);
  const legacy = await page.request.post('/api/v1/events', {
    headers: { 'X-CSRF-Token': session.csrfToken },
    data: {
      title: 'Chuỗi kiểm thử',
      category: 'personal',
      date: options.today,
      start: '09:00',
      end: '10:00',
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      recurrenceEnd: end.toISOString().slice(0, 10),
    },
  });
  expect(legacy.status()).toBe(201);
  await page.goto('/calendar');
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await page
    .locator('.personal-timetable .semester-block[data-event-id]')
    .filter({ hasText: 'Chuỗi kiểm thử' })
    .click();
  await dialog.getByRole('button', { name: 'Sửa lần diễn ra này' }).click();
  await expect(dialog.getByLabel('Ngày', { exact: true })).toHaveCount(0);
  await dialog.getByLabel('Tên sự kiện').fill('Lần riêng');
  await dialog.getByRole('button', { name: 'Lưu sự kiện' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await page
    .locator('.personal-timetable .semester-block[data-event-id]')
    .filter({ hasText: 'Lần riêng' })
    .click();
  await dialog
    .getByRole('button', { name: 'Các lần đã điều chỉnh / hủy' })
    .click();
  await dialog.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await expect(
    dialog.getByText('Chưa có lần diễn ra nào được điều chỉnh hoặc hủy.'),
  ).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Đóng', exact: true }),
  ).toBeEnabled();
  await page.keyboard.press('Escape');
  await page
    .locator('.personal-timetable .semester-block[data-event-id]')
    .filter({ hasText: 'Chuỗi kiểm thử' })
    .click();
  await dialog.getByRole('button', { name: 'Sửa lần diễn ra này' }).click();
  await dialog.getByRole('button', { name: 'Hủy lần này' }).click();
  await dialog.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(
    page.locator('.personal-timetable .semester-block[data-event-id]'),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Khoảng thời gian sau' }).click();
  await page
    .locator('.personal-timetable .semester-block[data-event-id]')
    .filter({ hasText: 'Chuỗi kiểm thử' })
    .click();
  await dialog
    .getByRole('button', { name: 'Các lần đã điều chỉnh / hủy' })
    .click();
  await expect(dialog.getByText(/Đã hủy/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await expect(
    dialog.getByRole('button', { name: 'Đóng', exact: true }),
  ).toBeEnabled();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Khoảng thời gian trước' }).click();
  await page
    .locator('.personal-timetable .semester-block[data-event-id]')
    .filter({ hasText: 'Chuỗi kiểm thử' })
    .click();
  await dialog
    .getByRole('button', { name: 'Sửa cả chuỗi', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Xóa cả chuỗi', exact: true })
    .click();
  await dialog.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await page.reload();
  await expect(
    page.locator('.personal-timetable .semester-block[data-event-id]'),
  ).toHaveCount(0);
});
