import { test, expect, type Page } from '@playwright/test';
import { CURRENT_RELEASE } from '../src/config/release-notes';
import { readFile, writeFile } from 'node:fs/promises';
test.use({ storageState: { cookies: [], origins: [] } });
const release = (page: Page) =>
  page.getByRole('dialog', { name: 'MyUIT có gì mới?' });
async function ready(page: Page) {
  await expect(page.locator('.data-loading-overlay')).toBeHidden();
}
async function hideUntilEditing(page: Page) {
  await page.addInitScript(() =>
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    }),
  );
}
async function showDocument(page: Page) {
  await page.evaluate(() => {
    delete (document as unknown as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
}
async function quiet(page: Page, mode = 'on') {
  await page.addInitScript(
    ({ id, mode }) => {
      localStorage.setItem(
        'myuit:release-notes:v1',
        JSON.stringify({ version: 1, suppressed: [id] }),
      );
      if (!localStorage.getItem('myuit:seasonal:v1'))
        localStorage.setItem(
          'myuit:seasonal:v1',
          JSON.stringify({ version: 1, mode, snowfall: true, mascot: true }),
        );
    },
    { id: CURRENT_RELEASE.id, mode },
  );
}
test('announcement uses session dismissal, per-release suppression, manual history and keyboard focus', async ({
  page,
  browser,
}) => {
  await page.goto('/dashboard');
  await ready(page);
  await expect(release(page)).toBeVisible({ timeout: 1000 });
  await expect(
    page.getByLabel('Không hiển thị lại thông báo này'),
  ).toBeFocused();
  await page.screenshot({ path: test.info().outputPath('release-dialog.png') });
  for (let index = 0; index < 7; index++) {
    await page.keyboard.press('Tab');
    expect(
      await release(page).evaluate((node) =>
        node.contains(document.activeElement),
      ),
    ).toBe(true);
  }
  await page.keyboard.press('Escape');
  await page.reload();
  await ready(page);
  await page.waitForTimeout(2300);
  await expect(release(page)).toBeHidden();
  await page.goto('/settings');
  await page
    .getByRole('button', { name: 'Xem bản cập nhật', exact: true })
    .click();
  await page.getByLabel('Không hiển thị lại thông báo này').check();
  await page.getByRole('button', { name: 'Đã hiểu', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Xem bản cập nhật', exact: true }),
  ).toBeFocused();
  const state = await page.context().storageState();
  const context = await browser.newContext({ storageState: state });
  const later = await context.newPage();
  await later.goto(new URL('/settings', page.url()).href);
  await ready(later);
  await later.waitForTimeout(2300);
  await expect(release(later)).toBeHidden();
  await later
    .getByRole('button', { name: 'Xem bản cập nhật', exact: true })
    .click();
  await expect(
    later.getByLabel('Không hiển thị lại thông báo này'),
  ).toBeChecked();
  await later.getByRole('button', { name: 'Đã hiểu', exact: true }).click();
  await later
    .getByRole('button', { name: 'Lịch sử cập nhật', exact: true })
    .click();
  await expect(
    later.getByRole('dialog', { name: 'Lịch sử cập nhật' }),
  ).toBeVisible();
  await later.getByRole('button', { name: 'Đã hiểu', exact: true }).click();
  await context.close();
});
test('announcement waits for focused editing and an open dialog', async ({
  page,
}) => {
  await hideUntilEditing(page);
  await page.goto('/calendar');
  await ready(page);
  await page.getByRole('tab', { name: 'Lịch hoạt động', exact: true }).click();
  await page
    .locator('.page-heading')
    .getByRole('button', { name: 'Thêm hoạt động', exact: true })
    .click();
  await showDocument(page);
  await page.waitForTimeout(2400);
  await expect(release(page)).toBeHidden();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(release(page)).toBeVisible({ timeout: 7000 });
});
test('season settings are live, durable, independent, reduced-motion aware and data-safe', async ({
  page,
}) => {
  await quiet(page);
  await page.goto('/settings');
  await ready(page);
  const before = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('myuit_local_v1');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const values = await Promise.all(
      [...db.objectStoreNames].map(
        (name) =>
          new Promise((resolve) => {
            const r = db.transaction(name).objectStore(name).getAll();
            r.onsuccess = () => resolve([name, r.result]);
          }),
      ),
    );
    db.close();
    return values;
  });
  const setting = page.getByRole('combobox', {
    name: 'Chế độ Noel',
    exact: true,
  });
  await expect(page.locator('html')).toHaveAttribute(
    'data-season',
    'christmas',
  );
  await page
    .getByRole('checkbox', { name: 'Tuyết rơi', exact: true })
    .uncheck();
  await page
    .getByRole('checkbox', { name: 'Hiển thị người tuyết', exact: true })
    .uncheck();
  await setting.selectOption('off');
  await expect(page.locator('html')).not.toHaveAttribute('data-season');
  await expect(
    page.getByRole('checkbox', { name: 'Tuyết rơi', exact: true }),
  ).toBeDisabled();
  await page.reload();
  await ready(page);
  await expect(setting).toHaveValue('off');
  await setting.selectOption('on');
  await expect(
    page.getByRole('checkbox', { name: 'Tuyết rơi', exact: true }),
  ).not.toBeChecked();
  await page.getByRole('checkbox', { name: 'Tuyết rơi', exact: true }).check();
  await expect(page.locator('.winter-snowfall')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.winter-snowfall')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('.winter-snowfall')).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.winter-snowfall')).toHaveCount(0);
  await page.evaluate(() => {
    delete (document as unknown as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.winter-snowfall')).toBeVisible();
  const after = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('myuit_local_v1');
      r.onsuccess = () => resolve(r.result);
    });
    const values = await Promise.all(
      [...db.objectStoreNames].map(
        (name) =>
          new Promise((resolve) => {
            const r = db.transaction(name).objectStore(name).getAll();
            r.onsuccess = () => resolve([name, r.result]);
          }),
      ),
    );
    db.close();
    return values;
  });
  expect(after).toEqual(before);
  await page.getByRole('switch', { name: /Giảm hiệu ứng chuyển động/ }).click();
  await expect(page.locator('.winter-snowfall')).toHaveCount(0);
  await page.addInitScript(() => {
    const state = { mounts: 0 };
    (
      window as unknown as { winterSnowBoot: { mounts: number } }
    ).winterSnowBoot = state;
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (
            node instanceof Element &&
            (node.matches('.winter-snowfall') ||
              node.querySelector('.winter-snowfall'))
          )
            state.mounts++;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await ready(page);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { winterSnowBoot: { mounts: number } })
          .winterSnowBoot.mounts,
    ),
  ).toBe(0);
  await expect(
    page.getByRole('switch', { name: /Giảm hiệu ứng chuyển động/ }),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.winter-snowfall')).toHaveCount(0);
  await page.getByRole('switch', { name: /Giảm hiệu ứng chuyển động/ }).click();
  await expect(page.locator('.winter-snowfall')).toBeVisible();
});
test('pending PWA update interrupts announcements and deferral returns through the safety gate', async ({
  page,
}) => {
  const swPath = new URL('../public/sw.js', import.meta.url),
    original = await readFile(swPath, 'utf8');
  try {
    await page.goto('/settings');
    await ready(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await ready(page);
    await expect(release(page)).toBeVisible();
    await writeFile(
      swPath,
      original + '\n// winter e2e worker update for the same app build.\n',
    );
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      await r!.update();
    });
    await expect(page.locator('.pwa-notice')).toBeVisible({ timeout: 15000 });
    await expect(release(page)).toBeHidden();
    await page.waitForTimeout(2300);
    await expect(release(page)).toBeHidden();
    await page
      .locator('.pwa-notice')
      .getByRole('button', { name: 'Để sau', exact: true })
      .click();
    await expect(release(page)).toBeVisible({ timeout: 7000 });
  } finally {
    await writeFile(swPath, original);
  }
});
test('unsaved academic edits prevent an announcement until explicitly saved', async ({
  page,
}) => {
  await hideUntilEditing(page);
  await page.goto('/academic');
  await ready(page);
  await page.getByLabel('ĐTBCTL mục tiêu', { exact: true }).fill('8');
  await page.locator('h1').click();
  await showDocument(page);
  await page.waitForTimeout(2400);
  await expect(release(page)).toBeHidden();
  await page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }).click();
  await expect(release(page)).toBeVisible({ timeout: 7000 });
});
test('decorations have bounded animations and stable post-hydration layout', async ({
  page,
}, testInfo) => {
  await quiet(page);
  await page.goto('/dashboard');
  await ready(page);
  const metrics = await page.evaluate(async () => {
    let shifts = 0,
      longTasks = 0;
    const layout = new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        if (
          !(entry as PerformanceEntry & { hadRecentInput: boolean })
            .hadRecentInput
        )
          shifts += (entry as PerformanceEntry & { value: number }).value;
    });
    layout.observe({ type: 'layout-shift' });
    const tasks = new PerformanceObserver((list) => {
      longTasks += list.getEntries().length;
    });
    tasks.observe({ type: 'longtask' });
    await new Promise((resolve) => setTimeout(resolve, 1200));
    layout.disconnect();
    tasks.disconnect();
    return {
      shifts,
      longTasks,
      particles: document.querySelectorAll('.winter-snowfall i').length,
      animatedParticles: document
        .getAnimations()
        .filter(
          (animation) =>
            (animation.effect as KeyframeEffect | null)?.target instanceof
              HTMLElement &&
            (
              (animation.effect as KeyframeEffect).target as HTMLElement
            ).closest('.winter-snowfall'),
        ).length,
    };
  });
  expect(metrics.shifts).toBe(0);
  expect(metrics.particles).toBe(24);
  expect(metrics.animatedParticles).toBeLessThanOrEqual(24);
  await testInfo.attach('winter-performance', {
    body: JSON.stringify(metrics, null, 2),
    contentType: 'application/json',
  });
});
test('winter renders without overflow at 1440, 768 and 375 in both themes', async ({
  page,
}, testInfo) => {
  await quiet(page);
  for (const width of [1440, 768, 375])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme as 'light' | 'dark' });
      await page.goto('/dashboard');
      await ready(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('.winter-mascot')).toHaveCount(1);
      await expect(page.locator('.winter-mascot')).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(await page.locator('.winter-snowfall i:visible').count()).toBe(
        width > 1023 ? 24 : width > 600 ? 12 : 6,
      );
      await page.screenshot({
        path: testInfo.outputPath(`winter-${width}-${theme}.png`),
        fullPage: true,
      });
    }
  for (const route of [
    '/calendar',
    '/registration-plans',
    '/academic',
    '/courses',
    '/goals',
    '/study-resources',
  ]) {
    await page.goto(route);
    await ready(page);
    await expect(page.locator('h1')).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(page.locator('.winter-mascot')).toHaveCount(0);
  }
});
test('blocked decoration storage keeps settings usable with a clear session-only message', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (
        key.startsWith('myuit:seasonal') ||
        key.startsWith('myuit:release-notes')
      )
        throw new DOMException('Synthetic quota', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.goto('/settings');
  await ready(page);
  await expect(release(page)).toBeVisible();
  await page.getByRole('button', { name: 'Đã hiểu', exact: true }).click();
  await page
    .getByRole('combobox', { name: 'Chế độ Noel', exact: true })
    .selectOption('on');
  await expect(page.locator('html')).toHaveAttribute(
    'data-season',
    'christmas',
  );
  await expect(
    page.getByText(
      'Trình duyệt chưa lưu được tùy chọn. Thay đổi vẫn áp dụng trong phiên này.',
    ),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Xem bản cập nhật', exact: true })
    .click();
  await page.getByLabel('Không hiển thị lại thông báo này').check();
  await page.getByRole('button', { name: 'Đã hiểu', exact: true }).click();
  await page.waitForTimeout(2300);
  await expect(release(page)).toBeHidden();
});
