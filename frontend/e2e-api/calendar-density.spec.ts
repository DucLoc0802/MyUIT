import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';

test('compact month preserves details, complete days and legacy plans while the planner defaults to imported data', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const signup = await page.request.post('/api/v1/auth/register', {
    data: {
      displayName: 'Minh họa lịch tháng',
      email: `density-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    },
  });
  expect(signup.status()).toBe(201);
  const { csrfToken } = (await signup.json()) as { csrfToken: string };
  const headers = { 'X-CSRF-Token': csrfToken };
  const personal = await page.request.post('/api/v1/events', {
    headers,
    data: {
      title: 'Lớp cá nhân đã lưu',
      category: 'class',
      date: '2026-10-20',
      start: '17:00',
      end: '17:30',
      location: 'Phòng tự chọn',
    },
  });
  expect(personal.status()).toBe(201);
  const manual = (await personal.json()) as { id: string };
  const legacyResponse = await page.request.post('/api/v1/registration-plans', {
    headers,
    data: { title: 'Phương án lịch cũ', eventIds: [manual.id] },
  });
  expect(legacyResponse.status()).toBe(201);
  const legacy = (await legacyResponse.json()) as { id: string };
  await page.goto('/registration-plans');
  await expect(page.getByLabel('Nguồn chọn lớp')).toHaveCount(0);
  await expect(page.locator('.planner-source-info')).toContainText(
    'Chưa nhập thời khóa biểu',
  );
  await expect(
    page.getByRole('heading', { name: 'Nhập tệp để chọn lớp' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Chọn lớp đã có trong lịch' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: /Phương án đã lưu/ }).click();
  await page
    .getByRole('button', {
      name: 'Mở phương án Phương án lịch cũ',
      exact: true,
    })
    .click();
  await expect(page.locator('.planner-source-info')).toContainText(
    'Phương án cũ · Lịch cá nhân',
  );
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 1 lớp');
  await page.getByLabel('Tên kế hoạch').fill('Bản nháp từ phương án cũ');
  await page.reload();
  await expect(page.getByLabel('Tên kế hoạch')).toHaveValue(
    'Bản nháp từ phương án cũ',
  );
  await expect(page.locator('.planner-source-info')).toContainText(
    'Phương án cũ',
  );

  const longTitle =
    'Phát triển ứng dụng web và hệ thống thông tin quản lý dữ liệu chuyên sâu';
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(
    fileURLToPath(
      new URL(
        '../../contracts/fixtures/section-groups.sample.xlsx',
        import.meta.url,
      ),
    ),
  );
  for (const sheet of workbook.worksheets)
    sheet.eachRow((row, index) => {
      if (index > 1 && row.getCell(1).value === 'PAIR001')
        row.getCell(3).value = longTitle;
    });
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)')
    .setInputFiles({
      name: 'calendar-density-synthetic.xlsx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    });
  await dialog.getByLabel('Tôi đã xem quy ước').check();
  page.once('dialog', (confirm) => confirm.accept());
  await dialog
    .getByRole('button', { name: 'Đọc tệp Excel', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 0 lớp');
  await expect(page.locator('.planner-source-info')).toContainText(
    'calendar-density-synthetic.xlsx',
  );
  await page.getByLabel('Tên kế hoạch').fill('Phương án tháng gọn');
  await page.getByLabel('Tìm môn hoặc lớp').fill('PAIR001');
  await page
    .getByRole('checkbox', { name: 'Chọn lớp PAIR001.R11', exact: true })
    .check();
  await page
    .getByRole('checkbox', { name: 'Chọn lớp PAIR001.R11.1', exact: true })
    .check();
  const calendarTab = page.getByRole('tab', { name: /Xem lịch/ });
  if (await calendarTab.isVisible()) await calendarTab.click();
  const table = page.locator('.planner-calendar .semester-table');
  await expect(table.locator('thead th')).toHaveText([
    'Tiết',
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7',
  ]);
  await expect(
    table.getByRole('rowheader', { name: 'Tiết 1 07:30–08:15', exact: true }),
  ).toBeVisible();
  await expect(
    table.getByRole('rowheader', { name: 'Tiết 6 13:00–13:45', exact: true }),
  ).toBeVisible();
  await expect(
    table.getByRole('rowheader', { name: 'Tiết 10 16:15–17:00', exact: true }),
  ).toBeVisible();
  await expect(table.locator('tbody th')).toHaveCount(10);
  await expect(
    page.getByText('Giờ tham chiếu theo tiết', { exact: true }),
  ).toHaveCount(0);
  await expect(
    table.locator('[data-section="PAIR001.R11"]').locator('xpath=ancestor::td'),
  ).toHaveAttribute('rowspan', '3');
  await expect(
    table
      .locator('[data-section="PAIR001.R11.1"]')
      .locator('xpath=ancestor::td'),
  ).toHaveAttribute('rowspan', '5');
  await page.addStyleTag({ content: '.toast { opacity: 0 !important; }' });
  await page
    .locator('.planner-calendar')
    .screenshot({ path: testInfo.outputPath('periods-planner.png') });
  const collapse = page.getByRole('button', {
    name: /Thu gọn thanh điều hướng/,
  });
  if (await collapse.isVisible()) {
    await collapse.click();
    await expect(table).toBeVisible();
  }
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  const plans = (await (
    await page.request.get('/api/v1/registration-plans')
  ).json()) as { id: string; title: string }[];
  const importedPlan = plans.find(
    (plan) => plan.title === 'Phương án tháng gọn',
  )!;
  const confirmed = await page.request.post(
    `/api/v1/registration-plans/${importedPlan.id}/registered-sections`,
    {
      headers,
      data: { codes: ['PAIR001.R11', 'PAIR001.R11.1'], attested: true },
    },
  );
  expect(confirmed.status()).toBe(200);
  for (let i = 0; i < 5; i++) {
    const result = await page.request.post('/api/v1/events', {
      headers,
      data: {
        title:
          i === 4
            ? 'Đi talkshow AI — Sự kiện cuối ngày'
            : `Hoạt động cá nhân ${i + 1}`,
        category: i === 4 ? 'meeting' : 'personal',
        date: '2026-10-06',
        start: `${10 + i}:00`,
        end: `${10 + i}:30`,
        location: 'Không gian kiểm thử',
      },
    });
    expect(result.status()).toBe(201);
  }
  for (let i = 1; i <= 5; i++) {
    const result = await page.request.post('/api/v1/events', {
      headers,
      data: {
        title: `Buổi học cá nhân bổ sung ${i}`,
        category: 'class',
        date: '2026-10-09',
        start: '07:30',
        end: '09:45',
        location: 'Phòng riêng',
      },
    });
    expect(result.status()).toBe(201);
  }
  const eventsBefore = await (
    await page.request.get('/api/v1/events?from=2026-09-28&to=2026-11-01')
  ).json();
  await page.goto('/calendar');
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-07');
  const personalTable = page.locator('.personal-period-table');
  await expect(
    personalTable.getByRole('rowheader', {
      name: 'Tiết 10 16:15–17:00',
      exact: true,
    }),
  ).toBeVisible();
  const axis = await personalTable.locator('thead th').first().boundingBox();
  expect(axis!.width).toBe(100);
  await expect(personalTable.locator('.academic-period-label')).toHaveCount(11);
  await expect(personalTable).toContainText('PAIR001.R11');
  await expect(personalTable).toContainText('Synthetic lecturer');
  await expect(personalTable).toContainText('HT1');
  await expect(personalTable.locator('.calendar-weekday strong')).toHaveText([
    'T2',
    'T3',
    'T4',
    'T5',
    'T6',
    'T7',
    'CN',
  ]);
  await expect(personalTable.locator('.calendar-weekday time')).toHaveText([
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    '11',
  ]);
  await page
    .getByRole('button', {
      name: 'Xem thêm 2 sự kiện ngày 2026-10-09',
      exact: true,
    })
    .click();
  await expect(
    dialog.locator('.personal-cluster-list .semester-block'),
  ).toHaveCount(5);
  await dialog
    .getByRole('button', { name: /Buổi học cá nhân bổ sung 5/ })
    .click();
  await expect(dialog).toContainText('Phòng riêng');
  await page.keyboard.press('Escape');
  await personalTable.screenshot({
    path: testInfo.outputPath('personal-unified.png'),
    style: '.skip-link { visibility: hidden !important; }',
  });
  const weeklyPractice = personalTable.locator(
    '[data-section="PAIR001.R11.1"]',
  );
  await expect(weeklyPractice).toContainText(longTitle);
  await expect(weeklyPractice).toContainText('Synthetic lecturer');
  await weeklyPractice.click();
  await expect(dialog).toContainText('PAIR001.R11.1');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  const dayPractice = personalTable.locator('[data-section="PAIR001.R11.1"]');
  await expect(dayPractice).toContainText(longTitle);
  await dayPractice.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('07:30 – 11:25');
  await expect(dialog).toContainText('HT1');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  const month = page.locator('.schedule-calendar.month');
  await expect(month.locator('.month-week-label')).toHaveText([
    'T2',
    'T3',
    'T4',
    'T5',
    'T6',
    'T7',
    'CN',
  ]);
  await expect(month.locator('.month-week-label').first()).toHaveCSS(
    'text-align',
    'center',
  );
  await expect(month.locator('.schedule-day')).toHaveCount(35);
  await expect(month.locator('.schedule-day').first()).toHaveAttribute(
    'data-date',
    '2026-09-28',
  );
  await expect(month.locator('.schedule-day').last()).toHaveAttribute(
    'data-date',
    '2026-11-01',
  );
  expect(await month.locator('.schedule-day header').allTextContents()).toEqual(
    expect.arrayContaining(['1+', '31+']),
  );
  for (const text of await month.locator('.month-date').allTextContents())
    expect(text).toMatch(/^\d{1,2}$/);
  await expect(month.locator('.semester-block')).toHaveCount(0);
  await expect(month).not.toContainText('PAIR001.R11');
  await expect(month).not.toContainText('Synthetic lecturer');
  await expect(month).not.toContainText('07:30');
  const busy = month.locator('[data-date="2026-10-06"]');
  await expect(busy.locator('.month-event-chip')).toHaveCount(3);
  await expect(
    busy.getByRole('button', { name: '+3 thêm', exact: true }),
  ).toBeVisible();
  await expect(busy.locator('.month-event-chip').first()).toHaveText(longTitle);
  await expect(busy.locator('.month-event-chip').first()).toHaveAttribute(
    'title',
    longTitle,
  );
  const dimensions = await busy
    .locator('.month-event-chip')
    .first()
    .evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      clipped:
        el.firstElementChild!.scrollWidth > el.firstElementChild!.clientWidth,
      ellipsis: getComputedStyle(el.firstElementChild!).textOverflow,
    }));
  expect(dimensions.height).toBeLessThanOrEqual(28);
  expect(dimensions.clipped).toBe(true);
  expect(dimensions.ellipsis).toBe('ellipsis');
  const cellHeights = await month
    .locator('.schedule-day')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(Math.max(...cellHeights) - Math.min(...cellHeights)).toBeLessThan(2);
  await busy.locator('.month-event-chip').first().focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText(longTitle);
  await expect(dialog).toContainText('PAIR001.R11');
  await expect(dialog).toContainText('Tiết 1–3');
  await expect(dialog).toContainText('07:30');
  await expect(dialog).toContainText('Synthetic lecturer');
  await expect(dialog).toContainText('B4.10');
  await expect(dialog).toContainText('Nhóm được tự xác nhận');
  await page.keyboard.press('Escape');
  await expect(busy.locator('.month-event-chip').first()).toBeFocused();
  await busy.getByRole('button', { name: '+3 thêm', exact: true }).click();
  await expect(
    dialog.locator('.month-day-list > button:not(.button)'),
  ).toHaveCount(6);
  await dialog.getByRole('button', { name: /Đi talkshow AI/ }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Chi tiết sự kiện' }),
  ).toBeVisible();
  await expect(dialog).toContainText('14:00');
  await expect(
    dialog.getByRole('button', { name: 'Chỉnh sửa sự kiện' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await month
    .locator('[data-date="2026-10-07"] .month-event-chip')
    .first()
    .click();
  await expect(dialog).toContainText('HT1');
  await expect(dialog).toContainText('Tiết 1–5');
  await page.keyboard.press('Escape');
  await month.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
  });
  await page.getByRole('button', { name: 'Tháng', exact: true }).focus();
  await expect(page.locator('.skip-link')).not.toBeFocused();
  if (testInfo.project.name === 'mobile') {
    await month.evaluate((el) => {
      window.scrollTo(0, scrollY + el.getBoundingClientRect().top - 72);
    });
    await page.screenshot({
      path: testInfo.outputPath('month-mobile-viewport.png'),
    });
  }
  await month.screenshot({ path: testInfo.outputPath('month-busy.png') });
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2027-02-10');
  await expect(month.locator('.schedule-day')).toHaveCount(28);
  await expect(month.locator('.month-event-chip')).toHaveCount(0);
  await month.locator('.month-date').first().click();
  await expect(dialog).toContainText('Chưa có sự kiện trong ngày này.');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Tháng', exact: true }).focus();
  await month.screenshot({ path: testInfo.outputPath('month-empty.png') });
  await page
    .getByRole('button', { name: 'Khoảng thời gian sau', exact: true })
    .click();
  await expect(month.locator('.schedule-day').first()).toHaveAttribute(
    'data-date',
    '2027-03-01',
  );
  await page
    .getByRole('button', { name: 'Khoảng thời gian trước', exact: true })
    .click();
  await expect(month.locator('.schedule-day').first()).toHaveAttribute(
    'data-date',
    '2027-02-01',
  );
  await page.getByRole('button', { name: 'Hôm nay', exact: true }).click();
  await expect(month.locator('.month-date[aria-current="date"]')).toHaveCount(
    1,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  const eventsAfter = await (
    await page.request.get('/api/v1/events?from=2026-09-28&to=2026-11-01')
  ).json();
  expect(eventsAfter).toEqual(eventsBefore);
  const legacyAfter = (await (
    await page.request.get('/api/v1/registration-plans')
  ).json()) as { id: string; title: string }[];
  expect(legacyAfter.find((plan) => plan.id === legacy.id)?.title).toBe(
    'Phương án lịch cũ',
  );
  await page.goto('/registration-plans');
  await expect(page.locator('.planner-source-info')).toContainText(
    'calendar-density-synthetic.xlsx',
  );
  await expect(page.getByLabel('Nguồn chọn lớp')).toHaveCount(0);
  await page.getByRole('button', { name: /Phương án đã lưu/ }).click();
  await page
    .getByRole('button', {
      name: 'Mở phương án Phương án lịch cũ',
      exact: true,
    })
    .click();
  await expect(page.locator('.planner-source-info')).toContainText(
    'Phương án cũ',
  );
  await page
    .getByRole('button', { name: 'Lập phương án từ tệp UIT', exact: true })
    .click();
  await expect(page.locator('.planner-source-info')).toContainText(
    'calendar-density-synthetic.xlsx',
  );
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 0 lớp');
  expect(errors).toEqual([]);
});
