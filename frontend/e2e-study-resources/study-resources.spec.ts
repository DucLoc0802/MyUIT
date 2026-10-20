import { test, expect } from '@playwright/test';
import { studyResources } from '../src/config/study-resources';

test('curated links, geometry, local logos, themes, keyboard and navigation', async ({
  page,
  context,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/study-resources');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Tài liệu học tập',
  );
  await expect(page).toHaveTitle('Tài liệu học tập | MyUIT');
  await expect(page.locator('html')).toHaveAttribute(
    'data-theme',
    info.project.use.colorScheme as string,
  );
  const cards = page.locator('.study-resource-card');
  await expect(cards).toHaveCount(5);
  await expect(cards.locator('h2')).toHaveText(
    studyResources.map((r) => r.name),
  );
  for (const [index, resource] of studyResources.entries()) {
    const card = cards.nth(index);
    await expect(card).toHaveAttribute('href', resource.url);
    await expect(card).toHaveAttribute('target', '_blank');
    await expect(card).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(card).toHaveAccessibleName(resource.name);
    await expect(card.locator('p')).toHaveText(resource.description);
    await expect(card.locator('a, button')).toHaveCount(0);
  }
  for (const logo of await cards.locator('img').all()) {
    await logo.scrollIntoViewIfNeeded();
    await expect(logo).toBeVisible();
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
  const svuitIcon = cards.first().locator('img');
  const iconUrl = await svuitIcon.evaluate((img: HTMLImageElement) => ({
    pathname: new URL(img.src).pathname,
    local: new URL(img.src).origin === location.origin,
  }));
  expect(iconUrl).toEqual({
    pathname: '/study-resources/svuit.ico',
    local: true,
  });
  const iconBox = await svuitIcon.boundingBox();
  expect(iconBox?.width).toBe(48);
  expect(iconBox?.height).toBe(48);
  const metrics = await cards.evaluateAll((elements) =>
    elements.map((card) => {
      const box = card.getBoundingClientRect();
      const content = card
        .querySelector('.study-resource-content')!
        .getBoundingClientRect();
      const url = card
        .querySelector('.study-resource-url')!
        .getBoundingClientRect();
      const description = card.querySelector('p')!.getBoundingClientRect();
      return {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        gap: description.y - url.bottom,
        centeredX: content.x + content.width / 2 - (box.x + box.width / 2),
        centeredY: content.y + content.height / 2 - (box.y + box.height / 2),
        contained: content.y >= box.y && content.bottom <= box.bottom,
      };
    }),
  );
  const [first, second, third, fourth, last] = metrics;
  if (!first || !second || !third || !fourth || !last)
    throw new Error('Expected five card measurements');
  const width = page.viewportSize()!.width;
  for (const metric of metrics) {
    expect(Math.abs(metric.width - first.width)).toBeLessThan(1);
    expect(Math.abs(metric.height - first.height)).toBeLessThan(1);
    expect(Math.abs(metric.centeredX)).toBeLessThan(1);
    expect(Math.abs(metric.centeredY)).toBeLessThan(1);
    expect(metric.contained).toBe(true);
    expect(metric.gap).toBeGreaterThanOrEqual(12);
    expect(metric.gap).toBeLessThanOrEqual(16);
    if (width >= 1200)
      expect(Math.abs(metric.width - metric.height)).toBeLessThan(1);
  }
  if (width > 700) {
    expect(first.y).toBe(second.y);
    expect(third.y).toBe(fourth.y);
    expect(second.x - first.x - first.width).toBeCloseTo(24);
    expect(last.x + last.width / 2).toBeCloseTo(
      (first.x + second.x + second.width) / 2,
    );
  } else {
    expect(metrics.every((metric) => metric.x === first.x)).toBe(true);
    expect(second.y).toBeGreaterThan(first.y + first.height);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: `../docs/ui-ux/screenshots/study-resources-${info.project.name}.png`,
    fullPage: true,
  });

  // Intercept third-party navigation: test destinations/new tabs without relying on external uptime.
  for (const [index, resource] of studyResources.entries()) {
    await context.route(resource.url, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<title>Resource destination</title>',
      }),
    );
    await cards.nth(index).focus();
    await expect(cards.nth(index)).toBeFocused();
    expect(
      await cards
        .nth(index)
        .evaluate((el) => getComputedStyle(el).outlineStyle),
    ).toBe('solid');
    const opened = context.waitForEvent('page');
    await page.keyboard.press('Enter');
    const tab = await opened;
    await tab.waitForURL(resource.url);
    expect(await tab.evaluate(() => window.opener === null)).toBe(true);
    await tab.close();
    await expect(page).toHaveURL(/\/study-resources$/);
  }
  await cards.first().focus();
  await page.keyboard.press('Tab');
  await expect(cards.nth(1)).toBeFocused();

  if (width > 960) {
    const nav = page.locator('#desktop-navigation');
    await expect(nav.locator('a')).toHaveCount(8);
    const hrefs = await nav
      .locator('a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(hrefs.slice(3, 6)).toEqual([
      '/courses',
      '/study-resources',
      '/academic',
    ]);
    await expect(
      nav.getByRole('link', { name: 'Tài liệu học tập', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await page
      .getByRole('button', { name: 'Thu gọn thanh điều hướng', exact: true })
      .click();
    await expect(
      nav.getByRole('link', { name: 'Tài liệu học tập', exact: true }),
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Mở rộng thanh điều hướng', exact: true })
      .click();
    await nav
      .getByRole('link', { name: 'Tra cứu môn học', exact: true })
      .click();
    await expect(page).toHaveURL(/\/courses$/);
    await nav
      .getByRole('link', { name: 'Tài liệu học tập', exact: true })
      .click();
  } else {
    await page
      .getByRole('button', { name: 'Mở điều hướng', exact: true })
      .click();
    const drawer = page.getByRole('dialog');
    await expect(
      drawer.getByRole('link', { name: 'Tài liệu học tập', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await drawer
      .getByRole('link', { name: 'Tra cứu môn học', exact: true })
      .click();
    await expect(drawer).not.toBeVisible();
    await expect(page).toHaveURL(/\/courses$/);
    await page
      .getByRole('button', { name: 'Mở điều hướng', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('link', { name: 'Tài liệu học tập', exact: true })
      .click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  }
  await expect(cards).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('image failures preserve content; reduced motion disables hover movement', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/_next/image?*', (route) => route.abort());
  await page.route('**/study-resources/studocu.svg', (route) => route.abort());
  await page.route('**/study-resources/svuit.ico', (route) => route.abort());
  await page.goto('/study-resources');
  const cards = page.locator('.study-resource-card');
  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator('.study-resource-logo-text')).toBeVisible();
    await expect(card.locator('h2')).toBeVisible();
    await expect(card.locator('p')).toBeVisible();
  }
  await cards.first().hover();
  const motion = await cards.first().evaluate((el) => {
    const style = getComputedStyle(el);
    return { transform: style.transform, transition: style.transitionDuration };
  });
  expect(motion.transform).toBe('none');
  // The shared accessibility stylesheet retains a 0.01ms transition-end event.
  expect(parseFloat(motion.transition)).toBeLessThanOrEqual(0.00001);
});
