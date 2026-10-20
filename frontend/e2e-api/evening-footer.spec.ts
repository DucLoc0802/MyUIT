import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { developerAttribution, attributionUrl } from '../src/config/developer';

test('weekly evening has two aligned rows, complete overflow, real times/recurrence and a global configurable footer', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const signup = await page.request.post('/api/v1/auth/register', {
    data: {
      displayName: 'Minh họa buổi tối',
      email: `evening-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    },
  });
  expect(signup.status()).toBe(201);
  const session = (await signup.json()) as { csrfToken: string };
  const headers = { 'X-CSRF-Token': session.csrfToken };
  const goal = await page.request.post('/api/v1/goals', {
    headers,
    data: {
      title: 'Mục tiêu độc lập',
      startDate: '2026-10-01',
      endDate: '2026-10-31',
      color: 'blue',
      reminder: false,
    },
  });
  expect(goal.status()).toBe(201);
  const goalId = ((await goal.json()) as { id: string }).id;
  const goalBefore = (await (
    await page.request.get(`/api/v1/goals/${goalId}`)
  ).json()) as { entries: unknown[] };
  const fixtures = [
    {
      title: 'Tự học buổi tối',
      date: '2026-10-06',
      start: '18:00',
      end: '19:00',
      category: 'study',
      weekdays: [2],
      recurrenceEnd: '2026-10-20',
    },
    {
      title: 'Hoạt động giao buổi',
      date: '2026-10-07',
      start: '17:30',
      end: '18:30',
      category: 'personal',
    },
    {
      title: 'Cuộc hẹn buổi tối',
      date: '2026-10-07',
      start: '20:00',
      end: '21:00',
      category: 'meeting',
    },
    ...[1, 2, 3, 4].map((n) => ({
      title: `Hoạt động tối ${n}`,
      date: '2026-10-08',
      start: `${17 + n}:00`,
      end: `${17 + n}:30`,
      category: n === 4 ? 'class' : 'personal',
    })),
    {
      title: 'Kết thúc đúng mốc',
      date: '2026-10-09',
      start: '17:00',
      end: '18:00',
      category: 'meeting',
    },
    {
      title: 'Tự học Chủ nhật',
      date: '2026-10-11',
      start: '18:00',
      end: '19:00',
      category: 'study',
    },
  ];
  for (const data of fixtures) {
    const result = await page.request.post('/api/v1/events', {
      headers,
      data: { ...data, location: 'Không gian kiểm thử' },
    });
    expect(result.status()).toBe(201);
  }
  await page.goto('/calendar');
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-07');
  const evening = page.getByRole('region', { name: 'Buổi tối', exact: true });
  await expect(evening.locator('.evening-table tbody tr')).toHaveCount(2);
  const row1 = evening.locator('.evening-table tbody tr').nth(0),
    row2 = evening.locator('.evening-table tbody tr').nth(1);
  await expect(
    row1.locator('[data-date="2026-10-05"] .evening-card'),
  ).toHaveCount(0);
  await expect(row1.locator('[data-date="2026-10-06"]')).toContainText(
    'Tự học buổi tối',
  );
  await expect(
    row2.locator('[data-date="2026-10-06"] .evening-card'),
  ).toHaveCount(0);
  await expect(row1.locator('[data-date="2026-10-07"]')).toContainText(
    'Hoạt động giao buổi',
  );
  await expect(row2.locator('[data-date="2026-10-07"]')).toContainText(
    'Cuộc hẹn buổi tối',
  );
  await expect(row1.locator('[data-date="2026-10-11"]')).toContainText(
    'Tự học Chủ nhật',
  );
  await expect(page.locator('.personal-period-table')).toContainText(
    'Kết thúc đúng mốc',
  );
  await expect(page.locator('.personal-period-table')).not.toContainText(
    'Hoạt động giao buổi',
  );
  expect(await evening.locator('tbody').innerText()).not.toMatch(/Tiết/);
  await expect(row1.locator('[data-date="2026-10-07"]')).toContainText(
    '17:30–18:30',
  );
  const dayHeader = await page
    .locator('.personal-period-table thead th')
    .nth(3)
    .boundingBox();
  const eveningCell = await row1
    .locator('[data-date="2026-10-07"]')
    .boundingBox();
  expect(Math.abs(dayHeader!.x - eveningCell!.x)).toBeLessThan(2);
  const academicScroll = page.locator('.personal-timetable .semester-scroll');
  await academicScroll.evaluate((el) => {
    el.scrollLeft = 60;
  });
  const academicBounds = await academicScroll.boundingBox();
  const addBounds = await evening
    .getByRole('button', { name: 'Thêm hoạt động buổi tối', exact: true })
    .boundingBox();
  expect(addBounds!.x + addBounds!.width).toBeLessThanOrEqual(
    academicBounds!.x + academicBounds!.width + 1,
  );
  expect(addBounds!.x).toBeGreaterThanOrEqual(academicBounds!.x);
  await academicScroll.evaluate((el) => {
    el.scrollLeft = 0;
  });
  const dialog = page.getByRole('dialog');
  await evening
    .getByRole('button', {
      name: 'Xem thêm 2 hoạt động buổi tối ngày 2026-10-08',
      exact: true,
    })
    .click();
  await expect(dialog).toContainText('Hoạt động tối 3');
  await expect(dialog).toContainText('Hoạt động tối 4');
  await dialog
    .getByRole('button')
    .filter({ hasText: 'Hoạt động tối 3' })
    .click();
  await expect(dialog).toContainText('20:00 – 20:30');
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog.getByLabel('Giờ bắt đầu').fill('20:15');
  await dialog.getByLabel('Giờ kết thúc').fill('20:45');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-07');
  await expect(
    evening.getByRole('button', {
      name: 'Xem thêm 2 hoạt động buổi tối ngày 2026-10-08',
      exact: true,
    }),
  ).toBeVisible();
  await evening
    .getByRole('button', {
      name: 'Thêm hoạt động buổi tối ngày 2026-10-10',
      exact: true,
    })
    .first()
    .click();
  await expect(dialog.getByLabel('Giờ bắt đầu')).toHaveValue('');
  await expect(dialog.getByLabel('Giờ kết thúc')).toHaveValue('');
  await dialog.getByLabel('Tên sự kiện').fill('Đi bộ buổi tối');
  await dialog.getByLabel('Giờ bắt đầu').fill('18:45');
  await dialog.getByLabel('Giờ kết thúc').fill('19:15');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(evening).toContainText('Đi bộ buổi tối');
  await evening.getByRole('button', { name: /Hoạt động giao buổi/ }).click();
  await expect(dialog).toContainText('17:30 – 18:30');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
  });
  await expect(page.locator('.toast')).toHaveCSS('opacity', '0');
  await page.screenshot({
    path: testInfo.outputPath('academic-evening.png'),
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await expect(evening).toHaveCount(1);
  await expect(
    page.locator('.evening-card').filter({ hasText: 'Cuộc hẹn buổi tối' }),
  ).toHaveCount(1);
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  await expect(page.locator('.schedule-calendar.month')).toContainText(
    'Cuộc hẹn buổi tối',
  );
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-13');
  await expect(evening).toContainText('Tự học buổi tối');
  const stored = (await (
    await page.request.get('/api/v1/events?from=2026-10-05&to=2026-10-11')
  ).json()) as { items: { title: string; start: string; end: string }[] };
  expect(
    stored.items.find((e) => e.title === 'Hoạt động giao buổi'),
  ).toMatchObject({ start: '17:30', end: '18:30' });
  expect(stored.items.find((e) => e.title === 'Hoạt động tối 3')).toMatchObject(
    { start: '20:15', end: '20:45' },
  );
  const after = (await (
    await page.request.get(`/api/v1/goals/${goalId}`)
  ).json()) as { entries: unknown[] };
  expect(after.entries).toEqual(goalBefore.entries);
  for (const route of [
    '/',
    '/calendar',
    '/registration-plans',
    '/goals',
    `/goals/${goalId}`,
    '/academic',
    '/settings',
  ]) {
    await page.goto(route);
    const footer = page.getByRole('contentinfo');
    await expect(footer).toContainText(`© ${new Date().getFullYear()} MyUIT`);
    await expect(footer).toContainText(
      `Phát triển bởi ${developerAttribution.ownerName.trim() || 'DuckLock'}`,
    );
    await expect(footer).toContainText('Dự án cá nhân');
    await expect(footer.locator('a')).toHaveCount(
      Number(!!attributionUrl(developerAttribution.githubUrl)) +
        Number(!!attributionUrl(developerAttribution.portfolioUrl)),
    );
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeVisible();
    await expect(footer).toHaveCSS('position', 'static');
    const main = await page.getByRole('main').boundingBox(),
      bounds = await footer.boundingBox();
    expect(bounds!.y).toBeGreaterThanOrEqual(main!.y + main!.height - 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  }
  await page.getByRole('contentinfo').screenshot({
    path: testInfo.outputPath('attribution-footer-component.png'),
  });
  await page.screenshot({
    path: testInfo.outputPath('attribution-footer.png'),
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
