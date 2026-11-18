import { test, expect } from '@playwright/test';

test('home hydrates, announces, reloads and navigates without development runtime errors', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto('/');
  const policy = response?.headers()['content-security-policy'] ?? '';
  expect(policy).toContain("'unsafe-eval'");
  expect(policy).toContain("object-src 'none'");
  expect(policy).toContain("frame-ancestors 'none'");
  await expect(page.locator('.data-loading-overlay')).toBeHidden();
  const release = page.getByRole('dialog', { name: 'MyUIT có gì mới?' });
  await expect(release).toBeVisible({ timeout: 1000 });
  await release.getByRole('button', { name: 'Đã hiểu', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.reload();
  await expect(page.locator('.data-loading-overlay')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Kế hoạch hôm nay là gì?',
  );
  // Use actual client navigation, including lazy calendar/catalog route trees.
  for (const route of [
    '/calendar',
    '/registration-plans',
    '/academic',
    '/courses',
    '/goals',
    '/study-resources',
    '/settings',
    '/',
  ]) {
    if (testInfo.project.name === 'mobile')
      await page
        .getByRole('button', { name: 'Mở điều hướng', exact: true })
        .click();
    const navigation =
      testInfo.project.name === 'mobile'
        ? page.getByRole('dialog', { name: 'Điều hướng MyUIT' })
        : page.locator('.desktop-sidebar');
    await navigation.locator(`a.nav-link[href="${route}"]`).click();
    await expect(page).toHaveURL((url) => url.pathname === route);
    await expect(page.locator('main h1')).toBeVisible();
  }
  expect(
    errors,
    'Development console and page errors, including eval/use warnings',
  ).toEqual([]);
});
