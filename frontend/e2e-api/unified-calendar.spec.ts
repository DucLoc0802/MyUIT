import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('unified timetable preserves arbitrary times, integrated breaks, Sundays, overlaps, cell CRUD and Month persistence', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const signup = await page.request.post('/api/v1/auth/register', {
    data: {
      displayName: 'Lịch cá nhân thống nhất',
      email: `unified-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    },
  });
  expect(signup.status()).toBe(201);
  const { csrfToken } = (await signup.json()) as { csrfToken: string };
  const headers = { 'X-CSRF-Token': csrfToken };
  const fixtures = [
    ['Talk Show', '2026-10-23', '07:00', '11:00', 'meeting'],
    ['Trước tiết một', '2026-10-19', '07:00', '07:30', 'personal'],
    ['Hẹn ăn trưa', '2026-10-20', '12:00', '12:45', 'meeting'],
    ['Cuối chiều', '2026-10-20', '17:00', '18:00', 'personal'],
    ['Họp giao buổi', '2026-10-21', '17:30', '18:30', 'meeting'],
    ['Tự học buổi tối', '2026-10-22', '19:00', '21:00', 'study'],
    ['Hẹn Chủ nhật', '2026-10-25', '09:00', '10:00', 'personal'],
    ['Nghỉ sáng', '2026-10-22', '09:45', '10:00', 'personal'],
    ['Nghỉ chiều', '2026-10-22', '15:15', '15:30', 'personal'],
    ['Lớp nhập tay trùng Talk Show', '2026-10-23', '08:00', '10:00', 'class'],
    ...Array.from({ length: 3 }, (_, i) => [
      `Hoạt động tối ${i + 1}`,
      '2026-10-22',
      `${21 + i}:00`,
      `${21 + i}:30`,
      'personal',
    ]),
    ...Array.from({ length: 5 }, (_, i) => [
      `Chồng lấn ngắn ${i + 1}`,
      '2026-10-19',
      '13:00',
      '13:45',
      'personal',
    ]),
  ];
  const ids = new Map<string, string>();
  for (const [title, date, start, end, category] of fixtures) {
    const result = await page.request.post('/api/v1/events', {
      headers,
      data: {
        title,
        date,
        start,
        end,
        category,
        location: title === 'Talk Show' ? 'Hội trường A' : '',
      },
    });
    expect(result.status()).toBe(201);
    ids.set(title!, ((await result.json()) as { id: string }).id);
  }
  const apiEvents = async () =>
    (await (
      await page.request.get('/api/v1/events?from=2026-10-19&to=2026-10-25')
    ).json()) as {
      items: {
        id: string;
        seriesId: string;
        title: string;
        start: string;
        end: string;
      }[];
    };
  const before = await apiEvents();
  await page.goto('/calendar');
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-23');
  const table = page.locator('.personal-period-table');
  await expect(table.locator('.calendar-weekday strong')).toHaveText([
    'T2',
    'T3',
    'T4',
    'T5',
    'T6',
    'T7',
    'CN',
  ]);
  await expect(
    page.getByRole('group', { name: 'Chế độ hiển thị lịch' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Hoạt động ngoài bảng tiết' }),
  ).toHaveCount(0);
  await expect(page.locator('.time-grid')).toHaveCount(0);
  const talk = table.getByRole('button', { name: /^Talk Show ·/ });
  await expect(talk).toContainText('07:00–11:00');
  await expect(talk).toContainText('Hội trường A');
  await expect(talk).toHaveCSS('background-color', 'rgb(21, 86, 107)');
  await expect(talk).toHaveCSS('text-align', 'center');
  await expect(talk.locator('xpath=ancestor::td')).toHaveAttribute(
    'data-date',
    '2026-10-23',
  );
  await expect(
    table.getByRole('button', { name: /^Lớp nhập tay trùng Talk Show ·/ }),
  ).toHaveCount(1);
  for (const [title] of fixtures.slice(1, 10))
    await expect(
      page
        .locator('.personal-timetable')
        .getByRole('button', { name: new RegExp('^' + title + ' ·') }),
    ).toHaveCount(1);
  await expect(table.locator('[data-slot="early"]')).toContainText(
    'Trước tiết một',
  );
  await expect(table.locator('[data-slot="midday"]')).toContainText(
    'Hẹn ăn trưa',
  );
  await expect(table.locator('[data-slot="late"]')).toContainText('Cuối chiều');
  await expect(table.locator('[data-slot="morning-break"]')).toContainText(
    'Nghỉ sáng',
  );
  await expect(table.locator('[data-slot="afternoon-break"]')).toContainText(
    'Nghỉ chiều',
  );
  await expect(table).not.toContainText('Họp giao buổi');
  const evening = page.getByRole('region', { name: 'Buổi tối', exact: true });
  await expect(evening.locator('tbody tr')).toHaveCount(2);
  await expect(evening).toContainText('17:30–18:30');
  await evening
    .getByRole('button', {
      name: 'Xem thêm 2 hoạt động buổi tối ngày 2026-10-22',
      exact: true,
    })
    .click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.locator('.evening-overflow-list .semester-block'),
  ).toHaveCount(4);
  await dialog.getByRole('button', { name: /^Hoạt động tối 3 ·/ }).click();
  await expect(dialog).toContainText('23:00 – 23:30');
  await page.keyboard.press('Escape');
  await table
    .getByRole('button', { name: 'Xem 5 sự kiện ngày 2026-10-19', exact: true })
    .click();
  await expect(
    dialog.locator('.personal-cluster-list .semester-block'),
  ).toHaveCount(5);
  await dialog.getByRole('button', { name: /^Chồng lấn ngắn 5 ·/ }).click();
  await expect(dialog).toContainText('13:00 – 13:45');
  await page.keyboard.press('Escape');
  await talk.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('07:00 – 11:00');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await expect(table.locator('.calendar-weekday time')).toHaveText(['23']);
  await expect(talk).toHaveCount(1);
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-25');
  await expect(table).toContainText('Hẹn Chủ nhật');
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  await page
    .getByRole('button', { name: 'Khoảng thời gian sau', exact: true })
    .click();
  await expect(table.locator('[data-event-id]')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Khoảng thời gian trước', exact: true })
    .click();
  expect(await apiEvents()).toEqual(before);
  await page.reload();
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-23');
  await expect(talk).toHaveCount(1);
  await table
    .getByRole('button', {
      name: 'Thêm sự kiện ngày 2026-10-23 lúc 16:15',
      exact: true,
    })
    .click();
  await expect(dialog.getByLabel('Ngày', { exact: true })).toHaveValue(
    '2026-10-23',
  );
  await expect(dialog.getByLabel('Giờ bắt đầu')).toHaveValue('16:15');
  await dialog.getByLabel('Tên sự kiện').fill('Tạo trực tiếp trong bảng');
  await dialog.getByLabel('Giờ bắt đầu').fill('17:05');
  await dialog.getByLabel('Giờ kết thúc').fill('17:40');
  await dialog.getByLabel('Phân loại').selectOption('meeting');
  await dialog.getByLabel('Địa điểm', { exact: true }).fill('Phòng A');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  const created = table.getByRole('button', {
    name: /^Tạo trực tiếp trong bảng ·/,
  });
  await expect(created).toContainText('17:05–17:40');
  const stored = (await apiEvents()).items.find(
    (event) => event.title === 'Tạo trực tiếp trong bảng',
  )!;
  expect(stored).toBeTruthy();
  await created.click();
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog.getByLabel('Tên sự kiện').fill('Sự kiện chuyển Chủ nhật');
  await dialog.getByLabel('Ngày', { exact: true }).fill('2026-10-25');
  await dialog.getByLabel('Giờ bắt đầu').fill('12:05');
  await dialog.getByLabel('Giờ kết thúc').fill('12:35');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-23');
  const moved = table.getByRole('button', {
    name: /^Sự kiện chuyển Chủ nhật ·/,
  });
  await expect(moved).toContainText('12:05–12:35');
  await expect(moved.locator('xpath=ancestor::td')).toHaveAttribute(
    'data-date',
    '2026-10-25',
  );
  expect(
    (await apiEvents()).items.find(
      (event) => event.title === 'Sự kiện chuyển Chủ nhật',
    )!.seriesId,
  ).toBe(stored.seriesId);
  if ((page.viewportSize()?.width ?? 1440) < 800) {
    const scroll = page.locator('.personal-timetable .semester-scroll');
    await scroll.evaluate((element) => {
      element.scrollLeft = 200;
    });
    const axis = await table.locator('tbody th').first().boundingBox();
    const bounds = await scroll.boundingBox();
    expect(Math.abs(axis!.x - bounds!.x)).toBeLessThan(3);
    await scroll.evaluate((element) => {
      element.scrollLeft = 0;
    });
  }
  if ((page.viewportSize()?.width ?? 1440) < 800) {
    await page
      .locator('.personal-timetable .semester-scroll')
      .evaluate((element) => {
        element.scrollLeft = 560;
      });
  }
  await page.locator('.personal-timetable').screenshot({
    path: info.outputPath('unified-week.png'),
    style: '.skip-link, .toast { visibility: hidden !important; }',
  });
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  const month = page.locator('.schedule-calendar.month');
  await expect(month.locator('[data-date="2026-10-23"]')).toContainText(
    'Talk Show',
  );
  await expect(month.locator('[data-date="2026-10-25"]')).toContainText(
    'Sự kiện chuyển Chủ nhật',
  );
  await expect(month.locator('.semester-block')).toHaveCount(0);
  await month.screenshot({
    path: info.outputPath('unified-month.png'),
    style: '.skip-link, .toast { visibility: hidden !important; }',
  });
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-25');
  await page.locator('.personal-timetable').screenshot({
    path: info.outputPath('unified-day.png'),
    style: '.skip-link, .toast { visibility: hidden !important; }',
  });
  await moved.click();
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog.getByRole('button', { name: 'Xóa', exact: true }).click();
  await dialog
    .getByRole('button', { name: 'Xác nhận xóa', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  expect((await apiEvents()).items).toHaveLength(before.items.length);
  expect(new Set((await apiEvents()).items.map((event) => event.id)).size).toBe(
    before.items.length,
  );
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
