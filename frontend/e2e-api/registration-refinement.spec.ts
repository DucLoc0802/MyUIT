import { test, expect } from '@playwright/test';
import ExcelJS from 'exceljs';
import { randomBytes } from 'node:crypto';

test('registration summary distinguishes source credits, incomplete pairs, saved plans and self-confirmation', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const registration = await page.request.post('/api/v1/auth/register', {
    data: {
      displayName: 'Kiểm thử giao diện đăng ký',
      email: `registration-ui-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    },
  });
  expect(registration.status()).toBe(201);
  await page.goto('/registration-plans');
  const stats = page.locator('.planner-summary');
  await expect(stats).toContainText('Đã chọn 0 lớp');
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '0 tín chỉ dự kiến',
  );
  await expect(
    page.getByRole('button', { name: 'Lưu phương án', exact: true }),
  ).toBeDisabled();

  const book = new ExcelJS.Workbook();
  const lt = book.addWorksheet('TKB LT');
  const th = book.addWorksheet('TKB TH');
  const columns = [
    'MAMH',
    'MALOP',
    'TENMH',
    'HTGD',
    'THU',
    'TIET',
    'CACHTUAN',
    'PHONGHOC',
    'NBD',
    'NKT',
    'MA LOP LT',
    'TENGV',
    'SOTC',
    'HOCKY',
    'NAMHOC',
  ];
  lt.addRow(columns);
  th.addRow(columns);
  const row = (
    course: string,
    suffix: string,
    format: string,
    day: number,
    periods: string,
    credits: number | string,
    parent = '',
  ) => [
    course,
    `${course}.${suffix}`,
    `Học phần kiểm thử ${course}`,
    format,
    day,
    periods,
    1,
    'Phòng mô phỏng',
    '2026-10-19',
    '2026-11-02',
    parent,
    'Giảng viên kiểm thử',
    credits,
    1,
    2026,
  ];
  lt.addRow(row('PAIRUI001', 'R11', 'LT', 2, '123', 3));
  th.addRow(row('PAIRUI001', 'R11.1', 'HT1', 4, '123', 1, 'PAIRUI001.R11'));
  lt.addRow(row('SINGLEUI001', 'R11', 'LT', 5, '678', 2.5));
  lt.addRow(row('UNKNOWNUI001', 'R11', 'LT', 6, '12', ''));
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)')
    .setInputFiles({
      name: 'synthetic-registration-ui.xlsx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(await book.xlsx.writeBuffer()),
    });
  await dialog.getByLabel('Tôi đã xem quy ước').check();
  await dialog
    .getByRole('button', { name: 'Đọc tệp Excel', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.planner-source-info')).toContainText(
    'HK 1 · Năm học 2026',
  );
  const search = page.getByLabel('Tìm môn hoặc lớp');
  const choose = (code: string) =>
    page.getByRole('checkbox', { name: `Chọn lớp ${code}`, exact: true });
  await search.fill('UNKNOWNUI001');
  await choose('UNKNOWNUI001.R11').check();
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    'Chưa rõ tín chỉ',
  );
  await choose('UNKNOWNUI001.R11').uncheck();
  await search.fill('SINGLEUI001');
  await choose('SINGLEUI001.R11').check();
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '2,5 tín chỉ dự kiến',
  );
  await choose('SINGLEUI001.R11').uncheck();
  await search.fill('PAIRUI001');
  await choose('PAIRUI001.R11').check();
  const group = page
    .locator('.planner-course')
    .filter({ has: choose('PAIRUI001.R11') });
  await expect(group.locator('.planner-group-state')).toHaveText('Thiếu TH');
  await expect(group.locator('.planner-course-heading')).toContainText(
    '2 lựa chọn',
  );
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '3 tín chỉ theo lớp',
  );
  await expect(page.locator('.planner-credit-stat small')).toContainText(
    'chưa xác minh tổng môn LT/TH',
  );
  await expect(stats).toContainText('Chưa lưu phương án');
  await page.screenshot({
    path: testInfo.outputPath('registration-incomplete.png'),
    fullPage: true,
  });
  await choose('PAIRUI001.R11.1').check();
  await expect(group.locator('.planner-group-state')).toHaveText('Đủ nhóm');
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '4 tín chỉ theo lớp',
  );
  await search.fill('SINGLEUI001');
  await choose('SINGLEUI001.R11').check();
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '6,5 tín chỉ theo lớp',
  );
  await search.fill('UNKNOWNUI001');
  await choose('UNKNOWNUI001.R11').check();
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '6,5 tín chỉ đã biết',
  );
  await expect(page.locator('.planner-credit-stat small')).toContainText(
    '1 lớp chưa rõ SOTC',
  );
  await choose('UNKNOWNUI001.R11').uncheck();
  await search.fill('PAIRUI001');
  await page.getByLabel('Lọc lớp').selectOption('HT1');
  await expect(page.locator('.planner-section')).toHaveCount(1);
  await expect(page.locator('.planner-course-heading')).toContainText(
    'Đã chọn 2',
  );
  await expect(stats).toContainText('Đã chọn 3 lớp');
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '6,5 tín chỉ theo lớp',
  );
  await page.getByLabel('Lọc lớp').selectOption('all');
  await search.fill('không có môn kiểm thử này');
  await expect(page.locator('.planner-course-list')).toContainText(
    'Không tìm thấy lớp',
  );
  await expect(stats).toContainText('Đã chọn 3 lớp');
  await search.fill('');
  await page
    .getByRole('checkbox', { name: 'Chỉ lớp đã chọn', exact: true })
    .check();
  const tools = page.getByRole('button', {
    name: 'Mã lớp & Script ĐKHP',
    exact: true,
  });
  await tools.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(tools).toBeFocused();
  await expect(tools).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('PAIRUI001.R11');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByLabel('Tên kế hoạch').fill('Phương án giao diện kiểm thử');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(stats).toContainText('Đã lưu phương án');
  await expect(stats).toContainText('Chưa xác nhận đăng ký');
  const saved = await page.request.get('/api/v1/registration-plans');
  const plans = (await saved.json()) as {
    id: string;
    sections: { code: string }[];
  }[];
  expect(plans).toHaveLength(1);
  expect(plans[0]!.sections.map((s) => s.code).sort()).toEqual([
    'PAIRUI001.R11',
    'PAIRUI001.R11.1',
    'SINGLEUI001.R11',
  ]);
  await page.reload();
  await page.getByRole('button', { name: /Phương án đã lưu \(1\)/ }).click();
  await dialog
    .getByRole('button', {
      name: 'Mở phương án Phương án giao diện kiểm thử',
      exact: true,
    })
    .click();
  await expect(stats).toContainText('Đã lưu phương án');
  await expect(page.locator('.planner-credit-stat dd')).toHaveText(
    '6,5 tín chỉ theo lớp',
  );
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await dialog
    .getByRole('checkbox', { name: 'Chọn tất cả', exact: true })
    .check();
  await dialog
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(stats).toContainText('Đã tự xác nhận 3 lớp');
  await expect(stats.locator('[data-tone="confirmed"]')).toBeVisible();
  await page.getByLabel('Tên kế hoạch').fill('Bản sao chưa lưu');
  await expect(stats).toContainText('Chưa lưu phương án');
  await expect(stats).toContainText('Chưa xác nhận đăng ký');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /Phương án đã lưu \(1\)/ }).click();
  await dialog
    .getByRole('button', {
      name: 'Mở phương án Phương án giao diện kiểm thử',
      exact: true,
    })
    .click();
  await expect(stats).toContainText('Đã tự xác nhận 3 lớp');
  await expect(page.locator('.main-column')).toHaveCSS(
    'background-color',
    'rgb(244, 248, 255)',
  );
  await expect(page.locator('.planner-controls')).toHaveCSS(
    'background-color',
    'rgb(234, 243, 255)',
  );
  await expect(tools).toHaveCSS('background-color', 'rgb(234, 242, 255)');
  await expect(page.locator('.toast')).toHaveCSS('opacity', '0');
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: testInfo.outputPath('registration-selection.png'),
    fullPage: true,
  });
  const calendarTab = page.getByRole('tab', { name: /Xem lịch/ });
  if (await calendarTab.isVisible()) await calendarTab.click();
  await expect(page.locator('.planner-calendar-count')).toHaveText(
    '3 lớp đã chọn',
  );
  await expect(page.locator('.semester-lecture').first()).toHaveCSS(
    'background-color',
    'rgb(16, 41, 75)',
  );
  await expect(page.locator('.semester-practice').first()).toHaveCSS(
    'background-color',
    'rgb(63, 37, 92)',
  );
  if ((page.viewportSize()?.width ?? 0) > 1100) {
    const left = await page.locator('.planner-selection').boundingBox();
    const right = await page.locator('.planner-calendar').boundingBox();
    expect(left!.y).toBe(right!.y);
    expect(right!.width).toBeGreaterThan(left!.width);
    expect(right!.x).toBeGreaterThan(left!.x + left!.width);
  }
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: testInfo.outputPath('registration-timetable.png'),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  // Client navigation retains loaded CSS, so verify page-scoped surface containment.
  await page.getByRole('link', { name: '← Lịch của tôi', exact: true }).click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.locator('.planner-controls')).toHaveCount(0);
  await page.goto('/courses');
  await expect(page.locator('.main-column')).toHaveCSS(
    'background-color',
    'rgb(244, 248, 255)',
  );
  const final = await page.request.get('/api/v1/registration-plans');
  expect(((await final.json()) as { id: string }[])[0]!.id).toBe(plans[0]!.id);
  expect(errors).toEqual([]);
});
