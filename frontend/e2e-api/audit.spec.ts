import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('audit delayed reload cannot restore private workspace after logout', async ({
  page,
}) => {
  const registered = await page.request.post('/api/v1/auth/register', {
    data: {
      email: `audit-race-${randomBytes(10).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
      displayName: 'Audit private sentinel',
    },
  });
  expect(registered.status()).toBe(201);
  await page.goto('/settings');
  const toggle = page.getByRole('switch', {
    name: /Giảm hiệu ứng chuyển động/,
  });
  await expect(toggle).toBeEnabled();
  let release!: () => void;
  let captured!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    captured = resolve;
  });
  await page.route('**/api/v1/goals', async (route) => {
    const response = await route.fetch();
    captured();
    await held;
    await route.fulfill({ response });
  });
  try {
    await toggle.click();
    await ready;
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Đăng xuất', exact: true })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    const completed = page.waitForResponse('**/api/v1/goals');
    release();
    await completed;
    await expect(page.locator('.toast')).toContainText('Đã lưu tùy chọn.');
    expect((await page.request.get('/api/v1/auth/session')).status()).toBe(401);
    await page.locator('.back-link').click();
    await expect(
      page.getByRole('heading', {
        name: 'Kế hoạch hôm nay là gì?',
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByText('Audit private sentinel', { exact: true }),
    ).toHaveCount(0);
  } finally {
    release();
  }
});

test('audit catalog searches reuse unchanged options within a mounted page', async ({
  page,
}) => {
  const registered = await page.request.post('/api/v1/auth/register', {
    data: {
      email: `audit-search-${randomBytes(10).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
      displayName: 'Audit catalog only',
    },
  });
  expect(registered.status()).toBe(201);
  let options = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/courses/options')
      options++;
  });
  await page.goto('/courses');
  await expect(page.locator('.catalog-card').first()).toBeVisible();
  for (const query of ['IT001', 'IT002']) {
    await page.getByRole('searchbox').fill(query);
    const response = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === '/api/v1/courses' &&
        new URL(r.url()).searchParams.get('q') === query,
    );
    await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
    await response;
    await expect(page.locator('.catalog-card').first()).toContainText(query);
  }
  expect(options).toBe(1);
});
