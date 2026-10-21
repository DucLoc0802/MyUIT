import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const navigation = [
  ['/', 'Tổng quan'],
  ['/calendar', 'Lịch của tôi'],
  ['/registration-plans', 'Đăng ký học phần'],
  ['/courses', 'Tra cứu môn học'],
  ['/study-resources', 'Tài liệu học tập'],
  ['/academic', 'Kế hoạch học tập'],
  ['/goals', 'Mục tiêu học tập'],
  ['/settings', 'Cài đặt'],
] as const;
const disclaimer =
  'MyUIT là dự án cá nhân, không phải hệ thống chính thức của Trường Đại học Công nghệ Thông tin.';

async function openNavigation(page: Page) {
  const toggle = page.getByRole('button', {
    name: 'Mở điều hướng',
    exact: true,
  });
  if (await toggle.isVisible()) await toggle.click();
  return page.getByRole('navigation', { name: 'Điều hướng chính' });
}

test('UIT branding, eight routes, persisted sidebar and existing academic records', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const remoteBranding: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/wikimedia\.org/.test(request.url()))
      remoteBranding.push(request.url());
  });
  for (const [route, title] of [
    ['/login', 'Đăng nhập'],
    ['/register', 'Đăng ký'],
  ] as const) {
    await page.goto(route);
    await expect(page).toHaveTitle(`${title} | MyUIT`);
    const logo = page.getByRole('img', { name: 'Logo UIT' });
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute('src', '/branding/uit-logo.svg');
    expect(
      await logo.evaluate(
        (element) => (element as HTMLImageElement).naturalWidth,
      ),
    ).toBeGreaterThan(0);
    await expect(page.getByText(disclaimer)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(
        `${title === 'Đăng nhập' ? 'login' : 'register'}.png`,
      ),
      fullPage: true,
    });
  }
  const email = `branding-${randomBytes(8).toString('hex')}@example.com`;
  const password = randomBytes(24).toString('hex');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử thương hiệu');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await expect(page).toHaveTitle('MyUIT');
  const icon = page.locator('link[rel="icon"]');
  await expect(icon).toHaveCount(1);
  const iconHref = await icon.getAttribute('href');
  expect(iconHref).toMatch(/^\/icon\.svg/);
  const response = await page.request.get(iconHref!);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
  expect(await response.text()).toContain('viewBox="0 0 100 100"');
  const logoResponse = await page.request.get('/branding/uit-logo.svg');
  expect(Buffer.from(await logoResponse.body())).toEqual(
    await readFile(new URL('../public/branding/uit-logo.svg', import.meta.url)),
  );
  let nav = await openNavigation(page);
  await expect(nav.getByRole('link')).toHaveText(
    navigation.map(([, label]) => label),
  );
  if (await page.getByRole('dialog').isVisible())
    await page.keyboard.press('Escape');
  for (const [route, label] of navigation.slice(1)) {
    nav = await openNavigation(page);
    const link = nav.getByRole('link', { name: label, exact: true });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${route}$`));
    await expect(page).toHaveTitle(`${label} | MyUIT`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(label);
    await expect(page.getByRole('contentinfo')).toContainText(disclaimer);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page.goto('/academic');
  const academicSession = await (
    await page.request.get('/api/v1/auth/session')
  ).json();
  expect(
    (
      await page.request.post('/api/v1/academic/records', {
        headers: { 'X-CSRF-Token': academicSession.csrfToken },
        data: {
          courseCode: 'TEST-BRAND',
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
  await expect(page.getByRole('dialog')).toContainText('TEST-BRAND');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Đóng', exact: true })
    .click();
  const before = await (
    await page.request.get('/api/v1/academic/records')
  ).json();
  const writes: string[] = [];
  page.on('request', (request) => {
    if (
      request.url().includes('/api/v1/') &&
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method())
    )
      writes.push(request.method() + ' ' + request.url());
  });
  await page.goto('/courses');
  await expect(page.locator('.catalog-list')).toBeVisible();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('courses.png'),
    fullPage: true,
  });
  const collapse = page.getByRole('button', {
    name: 'Thu gọn thanh điều hướng',
    exact: true,
  });
  if (await collapse.isVisible()) {
    await collapse.click();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute(
      'data-sidebar-collapsed',
      'true',
    );
    await expect(page.getByRole('img', { name: 'Logo UIT' })).toBeVisible();
    nav = await openNavigation(page);
    await expect(nav.getByRole('link')).toHaveCount(7);
    const catalog = nav.getByRole('link', {
      name: 'Tra cứu môn học',
      exact: true,
    });
    await expect(catalog).toHaveAttribute('aria-current', 'page');
    await catalog.focus();
    await expect(page.getByRole('tooltip')).toHaveText('Tra cứu môn học');
    await page.screenshot({
      path: testInfo.outputPath('collapsed.png'),
      fullPage: true,
    });
    await page
      .getByRole('button', { name: 'Mở rộng thanh điều hướng', exact: true })
      .click();
  } else {
    nav = await openNavigation(page);
    await expect(nav.getByRole('link')).toHaveCount(7);
    await expect(page.getByRole('img', { name: 'Logo UIT' })).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('mobile-navigation.png'),
      fullPage: true,
    });
    await page.keyboard.press('Escape');
  }
  await page.goto('/academic');
  await page
    .getByRole('button', { name: 'Đối chiếu điểm cũ vào học kỳ', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText('TEST-BRAND');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Đóng', exact: true })
    .click();
  expect(
    await (await page.request.get('/api/v1/academic/records')).json(),
  ).toEqual(before);
  expect(writes).toEqual([]);
  expect(remoteBranding).toEqual([]);
  expect(errors).toEqual([]);
});
