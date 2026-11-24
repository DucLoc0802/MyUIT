import { test, expect, type Page } from '@playwright/test';
const panel = (page: Page) => page.locator('.glass-window:visible');
async function put(
  page: Page,
  store: string,
  values: Record<string, unknown>[],
) {
  await page.evaluate(
    async ({ store, values }) => {
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open('myuit_local_v1');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      await new Promise<void>((res, rej) => {
        const tx = db.transaction(store, 'readwrite');
        for (const value of values) tx.objectStore(store).put(value);
        tx.oncomplete = () => res();
        tx.onabort = () => rej(tx.error);
      });
      db.close();
      const channel = new BroadcastChannel('myuit_local_sync');
      channel.postMessage({ store });
      channel.close();
    },
    { store, values },
  );
}
async function open(page: Page) {
  await page.clock.setFixedTime(new Date('2026-11-21T09:00:00+07:00'));
  await page.goto('/');
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
  if (
    (await page.locator('.hud-toggle').getAttribute('aria-expanded')) ===
    'false'
  )
    await page.locator('.hud-toggle').click();
}
const future = {
  id: 'future',
  title: 'IS207.R11 · Phát triển ứng dụng web',
  course: 'IS207.R11',
  date: '2026-11-23',
  start: '13:00',
  end: '16:10',
  timezone: 'Asia/Ho_Chi_Minh',
  location: 'B4.10',
  category: 'class',
  kind: 'teaching',
};
test('empty schedule offers the original ICS importer', async ({ page }) => {
  await open(page);
  await page
    .locator('.campus-hud')
    .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Nhập lịch ICS', exact: true }),
  ).toBeVisible();
});
test('future class is separate from today in HUD and Calendar Glass, and its room action retains the renderer', async ({
  page,
}) => {
  let downloads = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/map.glb')) downloads++;
  });
  await open(page);
  await put(page, 'events', [future]);
  const hud = page.locator('.campus-hud');
  await expect(hud.locator('.hud-today')).toContainText('Lịch hôm nay · 0');
  await expect(hud.locator('.hud-today')).toContainText(
    'Không có buổi học hôm nay.',
  );
  await expect(hud.locator('.hud-today')).not.toContainText('IS207.R11');
  await expect(hud.locator('.hud-future')).toContainText('Buổi học sắp tới');
  await expect(hud.locator('.next-class-date')).toContainText(
    'Thứ Hai · 23/11',
  );
  await expect(hud.locator('.next-class-event strong')).toHaveText(
    'Phát triển ứng dụng web',
  );
  await page.getByRole('link', { name: 'Lịch học', exact: true }).click();
  await expect(panel(page).locator('.hud-today')).not.toContainText(
    'IS207.R11',
  );
  await expect(panel(page).locator('.hud-future')).toContainText(
    'Thứ Hai · 23/11',
  );
  await panel(page)
    .getByRole('button', { name: 'Định vị phòng B4.10', exact: true })
    .click();
  await expect(
    page.frameLocator('.campus-frame').locator('.gis-room-dialog'),
  ).toContainText('B4.10');
  await expect(page.locator('.campus-hud')).toHaveCount(0);
  await page.goBack();
  await expect(panel(page).locator('.hud-future')).toContainText(
    'Buổi học sắp tới',
  );
  expect(downloads).toBe(1);
  await expect(page.locator('.campus-frame')).toHaveCount(1);
});
test('HUD counters, semantic groups and one scroll region preserve goals and deadline actions', async ({
  page,
}) => {
  await open(page);
  await put(page, 'events', [
    {
      ...future,
      id: 'deadline-future',
      kind: 'deadline',
      category: 'personal',
      location: '',
    },
  ]);
  const hud = page.locator('.campus-hud');
  await expect(hud.getByLabel('Đến hạn hôm nay: 0')).toBeVisible();
  await expect(hud.locator('.hud-deadlines')).toContainText('Sắp đến hạn · 1');
  await expect(hud.locator('.hud-goals')).toContainText(
    'Thêm mục tiêu học tập',
  );
  await expect(hud.getByRole('button', { name: 'Ngày ở campus', exact: true })).toHaveCount(0);
  await expect(hud.getByRole('button', { name: 'Dịch vụ sinh viên', exact: true })).toHaveCount(0);
  await page.locator('.hud-toggle').click();
  await expect(hud).toHaveAttribute('data-collapsed', 'true');
  await page.locator('.hud-toggle').click();
  await expect(hud).toHaveAttribute('data-collapsed', 'false');
  const scrolls = await hud.evaluate(
    (root) =>
      [root, ...root.querySelectorAll('*')].filter(
        (el) =>
          ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) &&
          el.scrollHeight > el.clientHeight,
      ).length,
  );
  expect(scrolls).toBeLessThanOrEqual(1);
});
test('current and later-today classes have distinct states and readable room actions', async ({
  page,
}) => {
  await open(page);
  await put(page, 'events', [
    {
      ...future,
      id: 'active',
      date: '2026-11-21',
      start: '08:00',
      end: '10:00',
    },
    {
      ...future,
      id: 'today',
      date: '2026-11-21',
      start: '11:00',
      end: '12:00',
    },
  ]);
  const hud = page.locator('.campus-hud');
  await expect(hud.locator('.hud-today')).toContainText('Lịch hôm nay · 2');
  await expect(hud.locator('.next-class-status').first()).toHaveText(
    'Đang học',
  );
  await expect(hud.locator('.next-class-status').last()).toHaveText(
    'Lớp tiếp theo hôm nay',
  );
  await expect(hud.locator('.hud-future')).toHaveCount(0);
  await expect(
    hud.getByRole('button', { name: 'Định vị phòng B4.10', exact: true }),
  ).toHaveCount(2);
});
test('GIS utility selection minimizes Glass without discarding it and avoids a competing HUD', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('link', { name: 'Lịch học', exact: true }).click();
  const gis = page.frameLocator('.campus-frame');
  for (const name of ['Về UIT', 'Về iMap', 'Lịch phòng', 'Tuyến xe']) {
    await gis.getByRole('button', { name, exact: true }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(page.locator('.campus-hud')).toHaveCount(0);
    await expect(
      gis.locator('.gis-navbar button[aria-current="page"]'),
    ).toContainText(name);
    if (name === 'Về UIT' || name === 'Về iMap') {
      const dialogBox = await gis.locator('.gis-dialog:visible').boundingBox();
      const dockBox = await page.locator('.campus-dock').boundingBox();
      expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(dockBox!.y);
    }
    await gis
      .locator('[role="dialog"]:visible')
      .getByRole('button', { name: 'Đóng', exact: true })
      .click();
    await expect(page.locator('.hud-toggle')).toBeVisible();
  }
  await page.getByRole('link', { name: 'Lịch học', exact: true }).click();
  await expect(panel(page)).toBeVisible();
});
test('room history hides competing HUD and restores it without another model load', async ({
  page,
}) => {
  let models = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/map.glb')) models++;
  });
  await open(page);
  await page.evaluate(() => {
    const url = new URL(location.href);
    url.searchParams.set('room', 'B4.10');
    history.pushState(null, '', url.pathname + url.search);
  });
  const room = page.frameLocator('.campus-frame').locator('.gis-room-dialog');
  await expect(room).toBeVisible();
  await expect(page.locator('.campus-hud')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('.hud-toggle')).toBeVisible();
  await expect(room).toHaveCount(0);
  await page.goForward();
  await expect(room).toBeVisible();
  await expect(page.locator('.campus-hud')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('.hud-toggle')).toBeVisible();
  expect(models).toBe(1);
});

test('shared theme tokens match across the iframe and focus remains visible', async ({
  page,
}) => {
  await open(page);
  const gis = page.frameLocator('.campus-frame');
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.appearance = value;
      document.documentElement.dataset.theme = value;
      localStorage.setItem('myuit:appearance', value);
      window.dispatchEvent(new Event('myuit:appearance-change'));
    }, theme);
    await expect
      .poll(() =>
        gis.locator('html').evaluate((el) => el.classList.contains('dark')),
      )
      .toBe(theme === 'dark');
    for (const token of ['--campus-panel', '--campus-accent', '--campus-ink']) {
      const parent = await page
        .locator('html')
        .evaluate(
          (el, token) => getComputedStyle(el).getPropertyValue(token).trim(),
          token,
        );
      expect(
        await gis
          .locator('html')
          .evaluate(
            (el, token) => getComputedStyle(el).getPropertyValue(token).trim(),
            token,
          ),
      ).toBe(parent);
    }
    await gis.getByRole('button', { name: 'Về UIT', exact: true }).focus();
    expect(
      await gis
        .getByRole('button', { name: 'Về UIT', exact: true })
        .evaluate((el) => getComputedStyle(el).outlineStyle),
    ).not.toBe('none');
  }
});

test('Christmas is bounded to chrome and follows settings and reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  await expect(page.locator('.winter-chrome-snow')).toHaveCount(0);
  await page.goto('/settings');
  await page
    .getByRole('combobox', { name: 'Chế độ Noel', exact: true })
    .selectOption('on');
  await page.getByRole('checkbox', { name: 'Tuyết rơi', exact: true }).check();
  await page.goto('/');
  await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
  await expect(page.locator('.winter-chrome-snow i')).toHaveCount(18);
  await expect(page.locator('.winter-logo-hat')).toBeVisible();
  for (const layer of await page.locator('.winter-chrome-snow').all()) {
    expect(
      await layer.evaluate((el) => el.getBoundingClientRect().height),
    ).toBeLessThanOrEqual(40);
    expect(
      await layer.evaluate((el) => getComputedStyle(el).pointerEvents),
    ).toBe('none');
  }
  await page.getByRole('link', { name: 'Lịch học', exact: true }).click();
  await expect(panel(page).locator('.winter-glass-rails')).toBeVisible();
  await expect(page.locator('.winter-chrome-snow i')).toHaveCount(34);
  await expect(panel(page).locator('.winter-glass-rails i')).toHaveCount(16);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.winter-chrome-snow i')).toHaveCount(0);
  await expect(panel(page).locator('.glass-titlebar .winter-chrome-snow')).toBeVisible();
  await page.goto('/settings');
  await page
    .getByRole('combobox', { name: 'Chế độ Noel', exact: true })
    .selectOption('off');
  await page.goto('/');
  await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
  await expect(page.locator('.winter-chrome-snow')).toHaveCount(0);
});

test('HUD and compact Calendar fit seven widths in both themes without nested scrolling', async ({
  page,
}) => {
  test.setTimeout(180000);
  await open(page);
  await put(page, 'events', [
    {
      ...future,
      title:
        'IS207.R11 · Phát triển ứng dụng web và hệ thống thông tin chuyên sâu với tên môn học dài',
    },
  ]);
  for (const width of [320, 360, 390, 430, 768, 1024, 1440])
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((theme) => {
        document.documentElement.dataset.appearance = theme;
        document.documentElement.dataset.theme = theme;
        localStorage.setItem('myuit:appearance', theme);
        window.dispatchEvent(new Event('myuit:appearance-change'));
      }, theme);
      const hud = page.locator('.campus-hud');
      if (
        (await page.locator('.hud-toggle').getAttribute('aria-expanded')) ===
        'false'
      )
        await page.locator('.hud-toggle').click();
      await expect(hud.locator('.hud-future')).toBeVisible();
      const box = await hud.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(hud.locator('.next-class-date')).toContainText('23/11');
      await page.getByRole('link', { name: 'Lịch học', exact: true }).click();
      await expect(panel(page).locator('.hud-future')).toBeVisible();
      expect(
        await panel(page).evaluate(
          (el) => el.scrollWidth <= el.clientWidth + 1,
        ),
      ).toBe(true);
      const scrolls = await panel(page).evaluate(
        (root) =>
          [root, ...root.querySelectorAll('*')].filter(
            (el) =>
              ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) &&
              el.scrollHeight > el.clientHeight,
          ).length,
      );
      expect(scrolls).toBeLessThanOrEqual(1);
      await panel(page)
        .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
        .click();
    }
});
