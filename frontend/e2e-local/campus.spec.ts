import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const gis = (page: Page) =>
  page.frameLocator('iframe[title="Bản đồ UIT iMap"]');
async function openMap(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.locator('.campus-frame')).toBeVisible();
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  await expect(gis(page).locator('model-viewer')).toBeVisible();
}
async function readyModel(page: Page) {
  const frame = page
    .frames()
    .find((f) => /\/gis(?:\/|$)/.test(new URL(f.url()).pathname))!;
  return frame.evaluate(() => {
    const model = document.querySelector('model-viewer') as HTMLElement & {
      loaded: boolean;
      getCameraOrbit: () => unknown;
      getDimensions: () => { x: number; y: number; z: number };
    };
    return {
      loaded: model.loaded,
      orbit: model.getCameraOrbit(),
      dimensions: model.getDimensions(),
      canvas: !!model.shadowRoot?.querySelector('canvas'),
    };
  });
}

test('real model, hotspots, floor, room and static assets load without CSP or page errors', async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  const tiles: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (
      m.type() === 'error' &&
      /Content Security|CSP|texture|WebAssembly/.test(m.text())
    )
      errors.push(m.text());
  });
  page.on('request', (r) => {
    if (r.url().includes('/preview.jpg')) tiles.push(r.url());
  });
  await openMap(page);
  const model = await readyModel(page);
  expect(model.loaded).toBe(true);
  expect(model.canvas).toBe(true);
  expect(model.dimensions.x).toBeGreaterThan(0);
  expect(tiles).toHaveLength(0);
  await gis(page).getByRole('button', { name: 'B', exact: true }).click();
  await expect(
    gis(page).getByRole('heading', { name: 'Tòa nhà B', exact: true }),
  ).toBeVisible();
  await expect(
    gis(page).getByRole('heading', { name: 'Tầng 4', exact: true }),
  ).toBeAttached();
  await gis(page).getByRole('button', { name: 'B4.10', exact: true }).click();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('Tầng 4');
  await expect(page).toHaveURL(/room=B4.10/);
  expect(errors).toEqual([]);
  const embedded = await request.get('/gis/hotspot/B/138');
  expect(embedded.status()).toBe(200);
  expect(embedded.headers()['x-frame-options']).toBe('SAMEORIGIN');
  expect(embedded.headers()['content-security-policy']).toContain(
    "frame-ancestors 'self'",
  );
  const ordinary = await request.get('/calendar');
  expect(ordinary.headers()['x-frame-options']).toBe('DENY');
  expect(ordinary.headers()['content-security-policy']).not.toContain(
    'wasm-unsafe-eval',
  );
});

test('B4.10 initial deep link survives slow data, reload and browser history', async ({
  page,
}) => {
  await page.route('**/gis/data/**/rooms.json', async (route) => {
    await new Promise((r) => setTimeout(r, 1800));
    await route.continue();
  });
  await openMap(page, '/campus-map?room=B4.10');
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10');
  expect(
    page
      .frames()
      .some((f) => new URL(f.url()).pathname === '/gis/hotspot/B/138'),
  ).toBe(true);
  await page.reload();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10', {
    timeout: 45000,
  });
  await page.goto('/?room=B3.02');
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B3.02', {
    timeout: 45000,
  });
  await page.goBack();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10', {
    timeout: 45000,
  });
  await page.goForward();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B3.02', {
    timeout: 45000,
  });
});

test('unknown room remains in URL; live search recovers without a substitute', async ({
  page,
}) => {
  await openMap(page, '/campus-map?room=UNKNOWN42');
  await expect(page.locator('.campus-message')).toContainText('UNKNOWN42');
  await expect(page).toHaveURL(/room=UNKNOWN42/);
  await expect(gis(page).locator('.gis-room-dialog')).toHaveCount(0);
  await gis(page)
    .getByRole('textbox', { name: 'Tìm phòng hoặc địa điểm' })
    .fill('B4.10');
  await gis(page)
    .locator('#search-input')
    .getByRole('button')
    .filter({ hasText: 'B4.10' })
    .click();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10');
  await expect(page).toHaveURL(/room=B4.10/);
  await page.goBack();
  await expect(page.locator('.campus-message')).toContainText('UNKNOWN42');
  await page.goForward();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10');
  await expect(page.locator('.campus-message')).toHaveCount(0);
});

test('hamburger and Khác share a drawer and retain the renderer, room and camera', async ({
  page,
}) => {
  await openMap(page, '/?room=B4.10');
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10');
  const frame = page.frames().find((f) => /\/gis(?:[/?]|$)/.test(f.url()))!;
  await frame.evaluate(() =>
    (
      document.querySelector('model-viewer') as HTMLElement & {
        jumpCameraToGoal: () => void;
      }
    ).jumpCameraToGoal(),
  );
  const before = await readyModel(page);
  await frame.evaluate(() => {
    document.documentElement.dataset.sessionTest = 'same-runtime';
  });
  await page
    .getByRole('button', { name: 'Mở điều hướng MyUIT', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Không gian MyUIT' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.campus-drawer')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Khác · Mở điều hướng MyUIT' })
    .click();
  await page.getByRole('button', { name: 'Đóng điều hướng MyUIT' }).click();
  expect(
    await frame.evaluate(() => document.documentElement.dataset.sessionTest),
  ).toBe('same-runtime');
  expect((await readyModel(page)).orbit).toEqual(before.orbit);
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10');
});

test('every Quick Dock action and every direct academic URL remains functional', async ({
  page,
}) => {
  const items = [
    ['Lịch học', '/calendar'],
    ['ĐKHP', '/registration-plans'],
    ['Tra cứu', '/courses'],
    ['Kế hoạch', '/academic'],
    ['Học tập', '/study'],
  ];
  for (const [label, path] of items) {
    await openMap(page);
    await page
      .getByRole('navigation', { name: 'Truy cập nhanh MyUIT' })
      .getByRole('link', { name: label, exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(path + '$'));
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1 }),
    ).toBeVisible();
    await expect(page.locator('.campus-frame')).toHaveCount(0);
    await expect(page.locator('.campus-dock')).toHaveCount(0);
  }
  for (const path of [
    '/dashboard',
    '/goals',
    '/study-resources',
    '/settings',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.desktop-sidebar')).toBeVisible();
  }
});

test('weather and optional public schedule failure leave map and GIS toolbar usable', async ({
  page,
}) => {
  await page.route('https://api.open-meteo.com/**', (route) => route.abort());
  await openMap(page);
  await gis(page)
    .getByRole('button', { name: 'Lịch phòng', exact: true })
    .click();
  await expect(
    gis(page).getByText(/Lịch phòng trực tuyến chưa được cấu hình/),
  ).toBeVisible();
  await gis(page).getByRole('button', { name: 'Đóng', exact: true }).click();
  await gis(page).getByRole('button', { name: 'Về iMap', exact: true }).click();
  await expect(
    gis(page).getByText('Thông tin ứng dụng', { exact: true }),
  ).toBeVisible();
});

test('pathfinding uses real gates and unavailable panorama preserves the map', async ({
  page,
}) => {
  await openMap(page, '/?room=B4.10');
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10');
  await gis(page)
    .locator('.gis-room-dialog')
    .getByRole('button', { name: 'Dẫn đường', exact: true })
    .click();
  await gis(page).getByPlaceholder('Chọn điểm đầu...').fill('Cổng A');
  await gis(page)
    .locator('#search-input')
    .getByRole('button')
    .filter({ hasText: 'Cổng A' })
    .click();
  await expect(gis(page).locator('.direction-line-svg')).toBeVisible();
  const frame = page.frames().find((f) => /\/gis(?:[/?]|$)/.test(f.url()))!;
  await frame.goto(new URL('/gis/scene/0-cng-a?embedded=1', page.url()).href);
  await expect(
    gis(page).getByText('Chế độ tham quan 360° chưa khả dụng.'),
  ).toBeVisible();
  await gis(page)
    .getByRole('button', { name: 'Quay lại bản đồ 3D', exact: true })
    .click();
  await expect(gis(page).locator('.gis-panorama')).toHaveCount(0);
  await expect(gis(page).locator('model-viewer')).toBeVisible();
});

test('panorama failure has an exit, and invalid bridge sources are ignored', async ({
  page,
}) => {
  await openMap(page);
  await page.evaluate(() =>
    window.postMessage(
      { version: 1, type: 'GIS_ERROR', message: 'forged' },
      location.origin,
    ),
  );
  await expect(page.getByText('forged', { exact: true })).toHaveCount(0);
  const frame = page.frames().find((f) => /\/gis(?:[/?]|$)/.test(f.url()))!;
  await frame.goto(new URL('/gis/scene/0-cng-a?embedded=1', page.url()).href);
  await expect(gis(page).locator('.gis-panorama-error')).toBeVisible({
    timeout: 30000,
  });
  await gis(page).getByRole('button', { name: 'Quay lại bản đồ 3D' }).click();
  await expect(gis(page).locator('.gis-panorama')).toHaveCount(0);
  await expect(gis(page).locator('model-viewer')).toBeVisible();
});

test('responsive map and drawer at all requested widths; themes and orientation', async ({
  page,
}, info) => {
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await openMap(page);
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme as 'light' | 'dark' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const box = await page.locator('.campus-frame').boundingBox();
      expect(box?.width).toBe(width);
      expect(box!.height).toBeGreaterThan(650);
      expect(
        await gis(page)
          .locator('html')
          .evaluate((el) => el.scrollWidth <= innerWidth),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(`campus-${width}-${theme}.png`),
      });
    }
    await page
      .getByRole('button', { name: 'Mở điều hướng MyUIT', exact: true })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Không gian MyUIT' }),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath(`drawer-${width}.png`) });
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({ width: 900, height: 390 });
  await expect(gis(page).locator('model-viewer')).toBeVisible();
});

test('Portal ICS class map link reads the occurrence without changing saved events', async ({
  page,
}) => {
  await page.goto('/calendar?date=2026-11-09');
  await expect(page.locator('h1')).toBeVisible();
  const fixture = readFileSync(
    new URL('../src/lib/fixtures/uit-portal-2026.ics', import.meta.url),
    'utf8',
  );
  await page
    .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
    .click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'Portal.ics',
    mimeType: 'text/calendar',
    buffer: Buffer.from(fixture),
  });
  const imported = page.getByRole('dialog', {
    name: 'Nhập lịch ICS',
    exact: true,
  });
  await expect(
    imported.getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /B4.10/ }).first()).toBeVisible(
    { timeout: 20000 },
  );
  await page.getByRole('button', { name: /B4.10/ }).first().click();
  const raw = () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const r = indexedDB.open('myuit_local_v1');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      const rows = await new Promise<unknown[]>((res, rej) => {
        const r = db.transaction('events').objectStore('events').getAll();
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      db.close();
      return rows;
    });
  const before = await raw();
  await page.getByRole('link', { name: 'Xem phòng trên bản đồ' }).click();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10', {
    timeout: 45000,
  });
  expect(await raw()).toEqual(before);
});
