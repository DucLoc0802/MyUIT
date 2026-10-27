import { test, expect, type Page } from '@playwright/test';

async function events(page: Page) {
  return page.evaluate(
    () =>
      (
        window as unknown as {
          __myuitAnalyticsEvents?: { type: string; url: string }[];
        }
      ).__myuitAnalyticsEvents ?? [],
  );
}

test('analytics follows the production gate and sanitizes pageviews across client navigation', async ({
  page,
}) => {
  const enabled = process.env.MYUIT_TEST_ANALYTICS === '1';
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/**', (route) => route.abort());
  // Exercise the installed SDK without sending test traffic to Vercel.
  await page.route('**/_vercel/insights/script.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `(() => {
      let beforeSend = event => event;
      window.__myuitAnalyticsEvents = [];
      const queue = window.vaq || [];
      window.va = (action, value) => {
        if (action === 'beforeSend') beforeSend = value;
        if (action === 'pageview' || action === 'event') {
          const event = beforeSend({ type: action, url: new URL(value.path || location.href, location.origin).href });
          if (event) window.__myuitAnalyticsEvents.push(event);
        }
      };
      for (const args of queue) window.va(...args);
    })();`,
    }),
  );
  await page.goto('/academic?note=private-value#secret');
  await expect(
    page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
  ).toBeVisible();
  if (enabled) {
    await expect
      .poll(() => events(page))
      .toEqual([{ type: 'pageview', url: 'http://127.0.0.1:3410/academic' }]);
    const script = page.locator('script[src="/_vercel/insights/script.js"]');
    await expect(script).toHaveAttribute('data-disable-auto-track', '1');
    const menu = page.getByRole('button', {
      name: 'Mở điều hướng',
      exact: true,
    });
    if (await menu.isVisible()) await menu.click();
    await page
      .getByRole('link', { name: 'Mục tiêu học tập', exact: true })
      .filter({ visible: true })
      .click();
    await expect.poll(async () => (await events(page)).length).toBe(2);
    expect((await events(page))[1]!.url).toBe('http://127.0.0.1:3410/goals');
    await page.evaluate(() => {
      const tracker = window as unknown as {
        va: (type: string, event: { path: string }) => void;
      };
      tracker.va('pageview', {
        path: '/goals/private-personal-id?note=private-note',
      });
      tracker.va('event', { path: '/goals?note=private-note' });
    });
    expect((await events(page)).at(-1)!.url).toBe(
      'http://127.0.0.1:3410/goals/[goalId]',
    );
    expect(await events(page)).toHaveLength(3);
    expect(JSON.stringify(await events(page))).not.toMatch(/private|secret/);
  } else {
    await expect(page.locator('script[src*="insights/script"]')).toHaveCount(0);
    expect(await events(page)).toEqual([]);
  }
  expect(errors).toEqual([]);
});
