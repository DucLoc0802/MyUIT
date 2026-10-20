import { test, expect, type Page, type Route } from '@playwright/test';
import { randomBytes } from 'node:crypto';
async function navigate(page: Page, label: string) {
  const menu = page.getByRole('button', { name: 'Mở điều hướng' });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: label, exact: true })
    .click();
  await expect(
    page.getByRole('main').getByRole('heading', { level: 1 }),
  ).toContainText(label === 'Tổng quan' ? 'Kế hoạch hôm nay là gì?' : label);
}
test('real registration, persisted goal/journal, reload and logout/login', async ({
  page,
}) => {
  const email = `browser-${randomBytes(8).toString('hex')}@example.com`;
  const password = randomBytes(24).toString('hex');
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Người dùng thật');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await navigate(page, 'Mục tiêu học tập');
  await expect(
    page.getByRole('heading', { name: 'Chinh phục Java & Spring Boot' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Tạo mục tiêu', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên mục tiêu').fill('Mục tiêu lưu thật');
  await dialog
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  const card = page.locator('article').filter({
    has: page.getByRole('heading', {
      name: 'Mục tiêu lưu thật',
      exact: true,
    }),
  });
  await card.getByRole('button', { name: 'Điểm danh hôm nay' }).click();
  await expect(
    card.getByRole('button', { name: 'Đã học hôm nay' }),
  ).toBeVisible();
  await card
    .getByRole('button', { name: 'Ghi chú Mục tiêu lưu thật', exact: true })
    .click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Ghi chú').fill('Ghi chú được lưu vào PostgreSQL.');
  await dialog.getByRole('button', { name: '9', exact: true }).click();
  await dialog.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(dialog).toHaveCount(0);
  await card.getByRole('button', { name: 'Đã học hôm nay' }).click();
  await page.reload();
  await expect(
    card.getByRole('button', { name: 'Điểm danh hôm nay' }),
  ).toBeVisible();
  await card.getByRole('link').click();
  await expect(
    page.getByText('Ghi chú được lưu vào PostgreSQL.', { exact: true }),
  ).toBeVisible();
  // A response from the previous session may arrive after a fresh login.
  let oldSessionRequest: Route | undefined;
  await page.route('**/api/v1/events?*', (route) => {
    if (!oldSessionRequest) oldSessionRequest = route;
    else void route.continue();
  });
  await navigate(page, 'Lịch của tôi');
  await expect.poll(() => !!oldSessionRequest).toBe(true);
  await navigate(page, 'Cài đặt');
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Đăng xuất' })
    .click();
  await expect(page).toHaveURL(/login/);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await oldSessionRequest!.fulfill({
    status: 401,
    contentType: 'application/json',
    body: JSON.stringify({ error: { message: 'Old session expired' } }),
  });
  await navigate(page, 'Mục tiêu học tập');
  await expect(
    page.getByRole('heading', { name: 'Mục tiêu lưu thật', exact: true }),
  ).toBeVisible();
});
test('real week-scoped calendar and academic record persist without fabricated GPA', async ({
  page,
}, testInfo) => {
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Lịch và học tập');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`calendar-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await navigate(page, 'Lịch của tôi');
  await page.getByRole('button', { name: 'Thêm sự kiện', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên sự kiện').fill('Lớp nhập tay kiểm thử');
  await dialog.getByLabel('Phân loại').selectOption('class');
  const date = (
    await (await page.request.get('/api/v1/academic/options')).json()
  ).today as string;
  await dialog
    .getByRole('combobox', { name: 'Từ tiết', exact: true })
    .selectOption('2');
  await dialog
    .getByRole('combobox', { name: 'Đến tiết', exact: true })
    .selectOption('3');
  await dialog.getByRole('button', { name: 'Lưu sự kiện' }).click();
  await expect(
    page
      .locator('[data-event-id]')
      .filter({ hasText: 'Lớp nhập tay kiểm thử' }),
  ).toHaveCount(1);
  await page.reload();
  await expect(
    page
      .locator('[data-event-id]')
      .filter({ hasText: 'Lớp nhập tay kiểm thử' }),
  ).toHaveCount(1);
  await page
    .getByRole('link', { name: 'Kế hoạch đăng ký & nhập thời khóa biểu' })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Đăng ký học phần',
  );
  await expect(page.locator('.planner-source-info')).toContainText(
    'Chưa nhập thời khóa biểu',
  );
  // Historical calendar-source plans remain readable; new plans now start from a workbook.
  const session = (await (
    await page.request.get('/api/v1/auth/session')
  ).json()) as { csrfToken: string };
  const calendar = (await (
    await page.request.get(`/api/v1/events?from=${date}&to=${date}`)
  ).json()) as { items: { id: string; seriesId?: string; title: string }[] };
  const classEvent = calendar.items.find(
    (event) => event.title === 'Lớp nhập tay kiểm thử',
  )!;
  const legacy = await page.request.post('/api/v1/registration-plans', {
    headers: { 'X-CSRF-Token': session.csrfToken },
    data: {
      title: 'Phương án lịch trước đây',
      eventIds: [classEvent.seriesId ?? classEvent.id],
    },
  });
  expect(legacy.status()).toBe(201);
  await page.reload();
  await page.getByRole('button', { name: /Phương án đã lưu/ }).click();
  await page
    .getByRole('button', {
      name: 'Mở phương án Phương án lịch trước đây',
      exact: true,
    })
    .click();
  await expect(page.locator('.planner-source-info')).toContainText(
    'Phương án cũ',
  );
  await page.getByLabel('Tên kế hoạch').fill('Kế hoạch cá nhân');
  await page.getByLabel('Tìm môn hoặc lớp').fill('Lớp nhập tay kiểm thử');
  await page
    .getByRole('checkbox', {
      name: 'Chọn lớp Lớp nhập tay kiểm thử',
      exact: true,
    })
    .check();
  if (await page.getByRole('tab', { name: /Xem lịch/ }).isVisible())
    await page.getByRole('tab', { name: /Xem lịch/ }).click();
  await expect(
    page.getByText('Không phát hiện trùng giờ ở các buổi đã có lịch.'),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(
    page.getByText('Đã lưu phương án', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await page.getByRole('button', { name: 'Tôi đã đăng ký chính thức' }).click();
  await expect(
    page
      .locator('.planner-summary')
      .getByText('Đã tự xác nhận', { exact: true }),
  ).toBeVisible();
  await navigate(page, 'Kế hoạch học tập');
  const academicSession = await (
    await page.request.get('/api/v1/auth/session')
  ).json();
  expect(
    (
      await page.request.post('/api/v1/academic/records', {
        headers: { 'X-CSRF-Token': academicSession.csrfToken },
        data: {
          courseCode: 'PERSONAL-001',
          courseName: 'Bản ghi kiểm thử cá nhân',
          credits: 3,
          grade: 8.5,
          semester: 'Học kỳ kiểm thử',
        },
      })
    ).status(),
  ).toBe(201);
  await page.reload();
  await page
    .getByRole('button', { name: 'Đối chiếu điểm cũ vào học kỳ', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText('PERSONAL-001');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Đóng', exact: true })
    .click();
  await expect(
    page.getByRole('region', { name: 'Kế hoạch học kỳ', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Điểm thực tế được ưu tiên; điểm dự kiến chỉ dùng cho mô phỏng.',
    ),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('academic-live.png'),
    fullPage: true,
  });
});
