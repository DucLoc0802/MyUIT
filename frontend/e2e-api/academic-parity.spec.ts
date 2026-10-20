import { test, expect, type Locator } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';

const course =
  'Phát triển ứng dụng web và hệ thống thông tin quản lý dữ liệu chuyên sâu';
async function measurements(table: Locator) {
  return table.evaluate((element) => ({
    rows: Array.from(
      element.querySelectorAll('tbody > tr'),
      (row) => row.getBoundingClientRect().height,
    ),
    axis: element.querySelector('col')!.getBoundingClientRect().width,
    cards: Array.from(
      element.querySelectorAll<HTMLButtonElement>(
        '.semester-block[data-section]',
      ),
      (card) => {
        const style = getComputedStyle(card);
        return {
          code: card.dataset.section,
          height: card.getBoundingClientRect().height,
          background: style.backgroundColor,
          color: style.color,
          align: style.textAlign,
          horizontal: style.alignItems,
          vertical: style.justifyContent,
          radius: style.borderRadius,
          font: getComputedStyle(card.querySelector('.semester-course-name')!)
            .fontSize,
        };
      },
    ),
  }));
}
test('personal academic timetable matches the approved semester cards and period geometry while keeping real weekly behavior', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const signup = await page.request.post('/api/v1/auth/register', {
    data: {
      displayName: 'So sánh thời khóa biểu',
      email: `academic-parity-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    },
  });
  expect(signup.status()).toBe(201);
  const { csrfToken } = (await signup.json()) as { csrfToken: string };
  const headers = { 'X-CSRF-Token': csrfToken };
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(
    fileURLToPath(
      new URL(
        '../../contracts/fixtures/section-groups.sample.xlsx',
        import.meta.url,
      ),
    ),
  );
  // Only a generated development workbook changes; no supplied workbook or existing owner is edited.
  for (const sheet of workbook.worksheets)
    sheet.eachRow((row, index) => {
      if (index > 1 && row.getCell(1).text === 'PAIR001')
        row.getCell(3).value = course;
      if (row.getCell(2).text === 'PAIR001.R11') row.getCell(6).value = '6789';
      if (row.getCell(2).text === 'ONLY001.R11') {
        row.getCell(3).value = 'Lớp ngắn dùng để kiểm tra giao diện';
        row.getCell(5).value = '5';
        row.getCell(6).value = '1';
        row.getCell(8).value = '';
        row.getCell(12).value = '';
      }
    });
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)')
    .setInputFiles({
      name: 'academic-parity-development-fixture.xlsx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    });
  await dialog.getByLabel('Tôi đã xem quy ước').check();
  await dialog
    .getByRole('button', { name: 'Đọc tệp Excel', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  const search = page.getByLabel('Tìm môn hoặc lớp');
  await search.fill('PAIR001.R11');
  for (const code of ['PAIR001.R11', 'PAIR001.R11.1'])
    await page
      .getByRole('checkbox', { name: `Chọn lớp ${code}`, exact: true })
      .check();
  await search.fill('ONLY001');
  await page
    .getByRole('checkbox', { name: 'Chọn lớp ONLY001.R11', exact: true })
    .check();
  await search.fill('');
  const tab = page.getByRole('tab', { name: /Xem lịch/ });
  if (await tab.isVisible()) await tab.click();
  const planner = page.locator('.planner-calendar .semester-table');
  await expect(planner.locator('thead th')).toHaveText([
    'Tiết',
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7',
  ]);
  await expect(planner.locator('thead time')).toHaveCount(0);
  await expect(
    planner
      .locator('[data-section="PAIR001.R11"]')
      .locator('xpath=ancestor::td'),
  ).toHaveAttribute('rowspan', '4');
  await expect(
    planner
      .locator('[data-section="PAIR001.R11.1"]')
      .locator('xpath=ancestor::td'),
  ).toHaveAttribute('rowspan', '5');
  const collapse = page.getByRole('button', {
    name: /Thu gọn thanh điều hướng/,
  });
  if (await collapse.isVisible()) {
    const before = await page.locator('.main-content').boundingBox();
    await collapse.click();
    await expect(
      page.getByRole('button', { name: /Mở rộng thanh điều hướng/ }),
    ).toBeVisible();
    const after = await page.locator('.main-content').boundingBox();
    expect(after!.width).toBeGreaterThan(before!.width);
  }
  const semester = await measurements(planner);
  await page.addStyleTag({ content: '.toast { opacity: 0 !important; }' });
  await page
    .locator('.planner-calendar')
    .screenshot({ path: info.outputPath('approved-planner.png') });
  await page
    .getByLabel('Tên kế hoạch')
    .fill('Đối chiếu giao diện học kỳ và tuần');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  const plans = (await (
    await page.request.get('/api/v1/registration-plans')
  ).json()) as { id: string; title: string; registeredCodes: string[] }[];
  const plan = plans.find(
    (value) => value.title === 'Đối chiếu giao diện học kỳ và tuần',
  )!;
  expect(plan).toBeTruthy();
  const confirmed = await page.request.post(
    `/api/v1/registration-plans/${plan.id}/registered-sections`,
    {
      headers,
      data: {
        codes: ['PAIR001.R11', 'PAIR001.R11.1', 'ONLY001.R11'],
        attested: true,
      },
    },
  );
  expect(confirmed.status()).toBe(200);
  for (const event of [
    {
      title: 'Hoạt động buổi tối được giữ',
      date: '2026-10-08',
      start: '19:00',
      end: '20:00',
    },
    {
      title: 'Cuộc hẹn Chủ nhật được giữ',
      date: '2026-10-11',
      start: '10:00',
      end: '11:00',
    },
  ])
    expect(
      (
        await page.request.post('/api/v1/events', {
          headers,
          data: { ...event, category: 'personal', location: '' },
        })
      ).status(),
    ).toBe(201);
  const beforeEvents = await (
    await page.request.get('/api/v1/events?from=2026-10-05&to=2026-10-11')
  ).json();
  await page.goto('/calendar');
  await page.getByLabel('Ngày đang xem', { exact: true }).fill('2026-10-07');
  const personal = page.locator('.personal-period-table');
  await expect(personal.locator('.calendar-weekday time')).toHaveText([
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    '11',
  ]);
  await expect(personal.locator('.academic-period-label')).toHaveCount(10);
  await expect(
    personal.getByRole('rowheader', {
      name: 'Tiết 1 07:30–08:15',
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    personal.getByRole('rowheader', {
      name: 'Tiết 10 16:15–17:00',
      exact: true,
    }),
  ).toBeVisible();
  const lecture = personal.locator('[data-section="PAIR001.R11"]');
  const practice = personal.locator('[data-section="PAIR001.R11.1"]');
  await expect(lecture).toHaveCSS('background-color', 'rgb(16, 41, 75)');
  await expect(practice).toHaveCSS('background-color', 'rgb(63, 37, 92)');
  await expect(lecture).toContainText('Tiết 6–9');
  await expect(lecture).toContainText('B4.10');
  await expect(practice).toContainText('HT1');
  await expect(practice).toContainText('Synthetic lecturer');
  await expect(practice).toContainText(course);
  await expect(personal).not.toContainText('Đã tự xác nhận trong MyUIT');
  await expect(personal.locator('.calendar-summary')).toHaveCount(0);
  const weekly = await measurements(personal);
  expect(weekly.axis).toBe(semester.axis);
  expect(weekly.axis).toBe(100);
  for (let index = 0; index < 10; index++) {
    expect(Math.abs(weekly.rows[index]! - semester.rows[index]!)).toBeLessThan(
      1,
    );
    expect(Math.abs(weekly.rows[index]! - 58)).toBeLessThan(1);
  }
  for (const card of weekly.cards) {
    const source = semester.cards.find((value) => value.code === card.code)!;
    expect(source).toBeTruthy();
    expect(Math.abs(card.height - source.height)).toBeLessThan(1);
    for (const key of [
      'background',
      'color',
      'align',
      'horizontal',
      'vertical',
      'radius',
      'font',
    ] as const)
      expect(card[key]).toBe(source[key]);
    expect(card.align).toBe('center');
    expect(card.vertical).toBe('center');
  }
  const short = personal.locator('[data-section="ONLY001.R11"]');
  await expect(short).toHaveClass(/semester-compact/);
  await expect(short.locator('.semester-lecturer')).toHaveCount(0);
  await expect(short.locator('.semester-location')).toBeHidden();
  await expect(personal.locator('.semester-block[data-section]')).toHaveCount(
    3,
  );
  await expect(page.locator('.evening-table tbody tr')).toHaveCount(2);
  await expect(page.locator('.evening-section')).toContainText(
    'Hoạt động buổi tối được giữ',
  );
  await expect(page.locator('.personal-period-table')).toContainText(
    'Cuộc hẹn Chủ nhật được giữ',
  );
  await page.addStyleTag({ content: '.toast { opacity: 0 !important; }' });
  await page
    .getByRole('heading', { name: 'Lịch của tôi', exact: true })
    .evaluate((heading) => {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    });
  if ((page.viewportSize()?.width ?? 1440) < 800) {
    await page
      .locator('.personal-timetable .semester-scroll')
      .evaluate((element) => {
        element.scrollLeft = 120;
      });
  }
  await page.locator('.personal-timetable').screenshot({
    path: info.outputPath('personal-week.png'),
    // Exclude the fixed skip-navigation overlay from this component-only capture.
    // Screenshot styles are temporary and do not change application accessibility.
    style: '.skip-link { visibility: hidden !important; }',
  });
  await info.attach('shared-period-and-card-measurements', {
    body: JSON.stringify({ semester, weekly }, null, 2),
    contentType: 'application/json',
  });
  if ((page.viewportSize()?.width ?? 1440) < 800) {
    const scroll = page.locator('.personal-timetable .semester-scroll');
    await scroll.evaluate((element) => {
      element.scrollLeft = 200;
    });
    const axis = await personal.locator('tbody th').first().boundingBox();
    const bounds = await scroll.boundingBox();
    expect(Math.abs(axis!.x - bounds!.x)).toBeLessThan(3);
    const row = personal.getByRole('rowheader', {
      name: 'Tiết 8 14:30–15:15',
      exact: true,
    });
    await row.scrollIntoViewIfNeeded();
    const pinned = await row.boundingBox();
    expect(
      await page.evaluate(
        ({ x, y }) => !!document.elementFromPoint(x, y)?.closest('th'),
        { x: pinned!.x + pinned!.width - 5, y: pinned!.y + pinned!.height / 2 },
      ),
    ).toBe(true);
    await scroll.evaluate((element) => {
      element.scrollLeft = 0;
    });
  }
  await page
    .getByRole('button', { name: 'Khoảng thời gian sau', exact: true })
    .click();
  await expect(personal.locator('.semester-block')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Khoảng thời gian trước', exact: true })
    .click();
  await expect(practice).toBeVisible();
  const afterNavigation = await (
    await page.request.get('/api/v1/events?from=2026-10-05&to=2026-10-11')
  ).json();
  expect(afterNavigation).toEqual(beforeEvents);
  await practice.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('PAIR001.R11.1');
  await expect(dialog).toContainText('07:30 – 11:25');
  await expect(dialog).toContainText('Synthetic lecturer');
  await page.keyboard.press('Escape');
  await expect(practice).toBeFocused();
  await practice.click();
  await dialog
    .getByRole('button', { name: 'Chỉnh sửa sự kiện', exact: true })
    .click();
  await dialog
    .getByLabel('Địa điểm', { exact: true })
    .fill('Phòng đổi ở một lần diễn ra');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(practice).toContainText('Phòng đổi ở một lần diễn ra');
  const afterPlans = (await (
    await page.request.get('/api/v1/registration-plans')
  ).json()) as typeof plans;
  expect(
    afterPlans.find((value) => value.id === plan.id)!.registeredCodes,
  ).toEqual(
    expect.arrayContaining(['PAIR001.R11', 'PAIR001.R11.1', 'ONLY001.R11']),
  );
  await page.getByRole('button', { name: 'Ngày', exact: true }).click();
  await expect(
    page.locator('.personal-period-table [data-section="PAIR001.R11.1"]'),
  ).toBeVisible();
  await expect(
    page.locator('.personal-period-table [data-section="PAIR001.R11.1"]'),
  ).toContainText('Synthetic lecturer');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  expect(errors).toEqual([]);
});
