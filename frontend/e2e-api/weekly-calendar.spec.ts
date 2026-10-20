import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
test('visible-week period events persist atomically without recurrence and preserve legacy clocks', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const register = await page.request.post('/api/v1/auth/register', {
    data: {
      email: `weekly-ui-${randomBytes(10).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
      displayName: 'Kiểm thử lịch tuần',
    },
  });
  expect(register.status()).toBe(201);
  const session = await register.json(),
    headers = { 'X-CSRF-Token': session.csrfToken };
  const seed = await page.request.post('/api/v1/events', {
    headers,
    data: {
      title: 'Lịch cũ giữ giờ',
      date: '2026-12-28',
      start: '17:30',
      end: '18:30',
      location: 'Địa điểm cũ',
      category: 'personal',
      weekdays: [1],
      recurrenceEnd: '2027-02-01',
    },
  });
  expect(seed.status()).toBe(201);
  const legacy = await seed.json();
  expect(
    (
      await page.request.post('/api/v1/events', {
        headers,
        data: {
          title: 'Lớp kiểm thử trùng giờ',
          date: '2026-12-28',
          start: '09:00',
          end: '10:00',
          category: 'class',
        },
      })
    ).status(),
  ).toBe(201);
  await page.goto('/calendar');
  await expect(
    page.getByRole('button', { name: 'Tuần', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Ngày đang xem')).toHaveCount(0);
  await page.getByRole('button', { name: 'Chọn tuần', exact: true }).click();
  await page.getByLabel('Ngày đang xem').fill('2026-12-30');
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: /T2/ })).toBeVisible();
  await page.getByRole('button', { name: 'Thêm sự kiện', exact: true }).click();
  let dialog = page.getByRole('dialog');
  for (const name of [
    'Giờ bắt đầu',
    'Giờ kết thúc',
    'Địa điểm',
    'Lặp hằng tuần',
    'Ngày',
  ])
    await expect(dialog.getByLabel(name, { exact: true })).toHaveCount(0);
  await dialog.getByLabel('Tên sự kiện').fill('Tự học theo tiết');
  for (const checkbox of await dialog.getByRole('checkbox').all())
    await checkbox.uncheck();
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText(
    'Chọn ít nhất một ngày',
  );
  await dialog.getByRole('checkbox', { name: /T2/ }).check();
  await dialog.getByRole('checkbox', { name: /T4/ }).check();
  await dialog
    .getByRole('combobox', { name: 'Từ tiết', exact: true })
    .selectOption('6');
  await dialog
    .getByRole('combobox', { name: 'Đến tiết', exact: true })
    .selectOption('3');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('tiết kết thúc');
  await dialog
    .getByRole('combobox', { name: 'Từ tiết', exact: true })
    .selectOption('2');
  await dialog
    .getByRole('combobox', { name: 'Đến tiết', exact: true })
    .selectOption('4');
  await dialog
    .getByLabel('Mô tả (không bắt buộc)')
    .fill('Chỉ áp dụng tuần đang xem.');
  await expect(dialog.getByText(/Trùng giờ với Lớp kiểm thử/)).toBeVisible();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath('weekly-event-form.png'),
    fullPage: true,
  });
  let lost = false;
  await page.route('**/api/v1/events/week', async (route) => {
    if (!lost) {
      lost = true;
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: '{}',
      });
    } else await route.continue();
  });
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('Máy chủ tạm thời');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  const list = await (
    await page.request.get('/api/v1/events?from=2026-12-28&to=2027-01-03')
  ).json();
  const created = list.items.filter(
    (e: { title: string }) => e.title === 'Tự học theo tiết',
  );
  expect(created).toHaveLength(2);
  expect(created.map((e: { date: string }) => e.date)).toEqual([
    '2026-12-28',
    '2026-12-30',
  ]);
  for (const event of created) {
    expect(event.start).toBe('08:15');
    expect(event.end).toBe('10:45');
    expect(event.weekdays).toEqual([]);
    expect(event.recurrenceEnd).toBeNull();
  }
  await page.reload();
  await page.getByRole('button', { name: 'Chọn tuần', exact: true }).click();
  await page.getByLabel('Ngày đang xem').fill('2026-12-30');
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(
    page.locator('[data-event-id]').filter({ hasText: 'Tự học theo tiết' }),
  ).toHaveCount(2);
  await page.getByRole('button', { name: 'Khoảng thời gian sau' }).click();
  await expect(
    page.locator('[data-event-id]').filter({ hasText: 'Tự học theo tiết' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Khoảng thời gian trước' }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath('weekly-timetable.png'),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const personal = page
    .locator('[data-event-id]')
    .filter({ hasText: 'Tự học theo tiết' })
    .first();
  await personal.click();
  dialog = page.getByRole('dialog');
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên sự kiện').fill('Tự học đã sửa');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await page
    .locator('[data-event-id]')
    .filter({ hasText: 'Lịch cũ giữ giờ' })
    .first()
    .click();
  dialog = page.getByRole('dialog');
  await dialog
    .getByRole('button', { name: 'Sửa lần diễn ra này', exact: true })
    .click();
  dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('combobox', { name: 'Từ tiết', exact: true }),
  ).toHaveValue('');
  await dialog.getByLabel('Tên sự kiện').fill('Lịch cũ giữ giờ đã sửa');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  const old = await (
    await page.request.get(`/api/v1/events/${legacy.id}`)
  ).json();
  expect(old.start).toBe('17:30');
  expect(old.end).toBe('18:30');
  expect(old.location).toBe('Địa điểm cũ');
  expect(old.weekdays).toEqual([1]);
  expect(old.exceptions).toHaveLength(1);
  expect(old.exceptions[0].start).toBe('17:30');
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Ngày', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  await expect(page.locator('.month-scroll')).toBeVisible();
  expect(errors).toEqual([]);
});
