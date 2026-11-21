import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const windowOf = (page: Page) => page.locator('.glass-window:visible');
const mapOf = (page: Page) => page.frameLocator('.campus-frame');
async function putEvents(page: Page, rows: Record<string, unknown>[]) {
  await page.evaluate(async (records) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('myuit_local_v1', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('events', 'readwrite');
      for (const record of records) tx.objectStore('events').put(record);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    const channel = new BroadcastChannel('myuit_local_sync');
    channel.postMessage({ store: 'events' });
    channel.close();
  }, rows);
}
async function open(page: Page, workspace = 'services') {
  await page.goto(`/campus-map?workspace=${workspace}`);
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  await expect(windowOf(page)).toBeVisible();
}
async function launch(page: Page, label: string) {
  await page
    .getByRole('button', { name: 'Mở điều hướng MyUIT', exact: true })
    .click();
  await page
    .getByRole('navigation', { name: 'Điều hướng MyUIT', exact: true })
    .getByRole('link', { name: label, exact: true })
    .click();
}
async function stored(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('myuit_local_v1', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const result: Record<string, unknown> = {};
    for (const name of Array.from(db.objectStoreNames))
      result[name] = await new Promise((resolve, reject) => {
        const r = db.transaction(name).objectStore(name).getAll();
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    db.close();
    return result;
  });
}

test('services aliases and ambiguous finance open verified native rooms and preserve Back/Forward context', async ({
  page,
}) => {
  let downloads = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/map.glb')) downloads++;
  });
  await open(page);
  await windowOf(page).getByRole('searchbox').fill('CTSV');
  await windowOf(page)
    .getByRole('link', { name: 'Xem Công tác sinh viên tại A101 trên bản đồ' })
    .click();
  await expect(page).toHaveURL(/room=A101/);
  await expect(windowOf(page)).toHaveCount(0);
  await expect(mapOf(page).locator('.gis-room-dialog')).toContainText('A101');
  await page.goBack();
  await expect(windowOf(page).getByRole('searchbox')).toHaveValue('CTSV');
  await page.goForward();
  await expect(mapOf(page).locator('.gis-room-dialog')).toContainText('A101');
  await page.goBack();
  await page.goForward();
  await launch(page, 'Dịch vụ sinh viên');
  await windowOf(page)
    .getByRole('link', { name: 'Xem Công tác sinh viên tại A101 trên bản đồ' })
    .click();
  await expect(windowOf(page)).toHaveCount(0);
  await page.goBack();
  await windowOf(page).getByRole('searchbox').fill('hoc phi');
  await expect(windowOf(page)).toContainText('Có nhiều vị trí');
  await expect(
    windowOf(page).getByRole('link', { name: /tại A11[13] trên bản đồ/ }),
  ).toHaveCount(2);
  await windowOf(page).getByRole('searchbox').fill('khong-ton-tai');
  await expect(windowOf(page)).toContainText('Chưa có dịch vụ phù hợp');
  expect(downloads).toBe(1);
  await expect(page.locator('.campus-frame')).toHaveCount(1);
});

test('missing service reference is explicit and offers no incorrect destination', async ({
  page,
}) => {
  const rooms = JSON.parse(
    readFileSync('../assets/campus/rooms.json', 'utf8'),
  ) as { id: number | string }[];
  await page.route('**/gis/data/*/rooms.json', (route) =>
    route.fulfill({ json: rooms.filter((r) => r.id !== 34) }),
  );
  await open(page);
  await windowOf(page).getByRole('searchbox').fill('CTSV');
  await expect(windowOf(page)).toContainText('Chưa xác minh đầy đủ vị trí');
  await expect(
    windowOf(page).getByRole('link', { name: /tại A101/ }),
  ).toHaveCount(0);
});

test('services narrow layout has usable input, scrolling, close and no page overflow', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await open(page);
  await windowOf(page).getByRole('searchbox').fill('y te');
  await expect(
    windowOf(page).getByRole('link', { name: /tại A103/ }),
  ).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 360);
  await page.screenshot({ path: info.outputPath('services-mobile.png') });
  await windowOf(page).getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  await expect(windowOf(page)).toHaveCount(0);
  await expect(page.locator('.campus-frame')).toBeVisible();
});

test('Campus Day empty state opens the existing ICS importer and standalone route works', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-16T01:00:00Z'));
  await open(page, 'day');
  await expect(windowOf(page)).toContainText('Chưa có hoạt động trong ngày');
  await windowOf(page)
    .getByRole('link', { name: 'Nhập lịch ICS', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: /Nhập lịch ICS/ }),
  ).toBeVisible();
  await page.goto('/campus-day?date=2026-11-17');
  await expect(page.getByLabel('Ngày xem lịch')).toHaveValue('2026-11-17');
  await expect(
    page.getByRole('heading', { name: 'Ngày ở campus', exact: true }),
  ).toBeVisible();
});

test('Campus Day reads live saved events, keeps unknown text and opens B4.10 without losing day state', async ({
  page,
}, info) => {
  await page.clock.setFixedTime(new Date('2026-11-16T01:00:00Z'));
  await open(page, 'day');
  await putEvents(page, [
    {
      id: 'day-b',
      title: 'Lớp tại B',
      date: '2026-11-16',
      start: '07:30',
      end: '09:00',
      location: 'B4.10',
      category: 'class',
      kind: 'teaching',
      timezone: 'Asia/Ho_Chi_Minh',
    },
    {
      id: 'day-next',
      title: 'Buổi tiếp theo',
      date: '2026-11-16',
      start: '09:30',
      end: '11:00',
      location: 'A101',
      category: 'class',
      kind: 'teaching',
      timezone: 'Asia/Ho_Chi_Minh',
    },
    {
      id: 'day-unknown',
      title: 'Ngoài campus',
      date: '2026-11-16',
      start: '15:00',
      end: '16:00',
      location: 'B99.99',
      category: 'personal',
      kind: 'personal',
    },
    {
      id: 'day-deadline',
      title: 'Nộp bài',
      date: '2026-11-16',
      start: '18:00',
      end: '19:00',
      location: 'A103',
      category: 'personal',
      kind: 'deadline',
    },
  ]);
  await expect(windowOf(page).locator('.campus-day-summary')).toContainText(
    'Đang học · Lớp tại B',
  );
  await expect(windowOf(page)).toContainText('B99.99');
  await expect(windowOf(page).locator('.campus-journey-stop')).toHaveCount(2);
  await page.screenshot({ path: info.outputPath('campus-day-desktop.png') });
  await windowOf(page)
    .getByRole('link', { name: 'Xem B4.10 của Lớp tại B trên bản đồ' })
    .click();
  await expect(mapOf(page).locator('.gis-room-dialog')).toContainText('B4.10');
  await page.goBack();
  await expect(windowOf(page).getByLabel('Ngày xem lịch')).toHaveValue(
    '2026-11-16',
  );
  await expect(windowOf(page)).toContainText('Lớp tại B');
});

test('actual native route is shown for connected rooms and disconnected graph returns an honest fallback', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-16T01:00:00Z'));
  await open(page, 'day');
  await putEvents(page, [
    {
      id: 'from-a',
      title: 'Điểm A101',
      date: '2026-11-16',
      start: '07:30',
      end: '09:00',
      location: 'A101',
      category: 'class',
      kind: 'teaching',
    },
    {
      id: 'to-a',
      title: 'Điểm A103',
      date: '2026-11-16',
      start: '09:30',
      end: '11:00',
      location: 'A103',
      category: 'class',
      kind: 'teaching',
    },
  ]);
  await windowOf(page)
    .getByRole('link', { name: 'Kiểm tra đường A101 → A103' })
    .click();
  await expect(mapOf(page).locator('.gis-direction')).toBeVisible();
  await expect(mapOf(page).locator('.gis-direction input').first()).toHaveValue(
    'A101',
  );
  await expect(mapOf(page).locator('.gis-direction input').last()).toHaveValue(
    'A103',
  );
  await expect
    .poll(() => mapOf(page).locator('.direction-line-svg line').count())
    .toBeGreaterThan(0);
  await page.goBack();
  await expect(windowOf(page)).toContainText('Điểm A101');
  await page.goForward();
  await expect(mapOf(page).locator('.gis-direction')).toBeVisible();
  await page.goBack();
  await page.route('**/gis/data/*/hotspot-edges.json', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto('/campus-map?room=A103&from=A101');
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  await expect(page.locator('.campus-message')).toContainText('chưa nối được');
  await expect(mapOf(page).locator('.gis-direction')).toHaveCount(0);
});

test('new tools retain one renderer and raw local data; protected drafts require genuine replacement approval', async ({
  page,
}, info) => {
  let downloads = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/map.glb')) downloads++;
  });
  await open(page);
  const before = await stored(page);
  const camera = () =>
    mapOf(page)
      .locator('model-viewer')
      .evaluate((el) => {
        const view = el as unknown as {
          getCameraOrbit(): { theta: number; phi: number; radius: number };
        };
        const { theta, phi, radius } = view.getCameraOrbit();
        return { theta, phi, radius };
      });
  const initial = await camera();
  await windowOf(page).getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  await page
    .locator('.hud-campus-tools')
    .getByRole('button', { name: 'Ngày ở campus', exact: true })
    .click();
  await expect(windowOf(page)).toHaveAttribute('data-module', 'day');
  await launch(page, 'Dịch vụ sinh viên');
  await expect(windowOf(page)).toHaveAttribute('data-module', 'services');
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toHaveCount(0);
  await launch(page, 'Đăng ký học phần');
  await windowOf(page)
    .getByLabel('Tên kế hoạch', { exact: true })
    .fill('Nháp Phase 3 cần giữ');
  await windowOf(page).getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  await page
    .locator('.hud-campus-tools')
    .getByRole('button', { name: 'Ngày ở campus', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true })
    .click();
  await launch(page, 'Đăng ký học phần');
  await expect(
    windowOf(page).getByLabel('Tên kế hoạch', { exact: true }),
  ).toHaveValue('Nháp Phase 3 cần giữ');
  expect(await stored(page)).toEqual(before);
  const after = await camera();
  expect(after.theta).toBeCloseTo(initial.theta, 4);
  expect(after.phi).toBeCloseTo(initial.phi, 4);
  expect(after.radius).toBeCloseTo(initial.radius, 4);
  expect(downloads).toBe(1);
  await expect(page.locator('.campus-frame')).toHaveCount(1);
  await info.attach('renderer-observation', {
    body: JSON.stringify({
      iframes: 1,
      modelDownloads: downloads,
      initialCamera: initial,
      finalCamera: after,
    }),
    contentType: 'application/json',
  });
});

test('Campus Day consumes real Portal ICS through the existing importer without changing stored records', async ({
  page,
}, info) => {
  await page.clock.setFixedTime(new Date('2026-11-09T01:00:00Z'));
  await page.goto('/calendar?import=ics');
  await page.locator('input[type=file]').setInputFiles({
    name: 'Portal.ics',
    mimeType: 'text/calendar',
    buffer: readFileSync('../frontend/src/lib/fixtures/uit-portal-2026.ics'),
  });
  await expect(
    page
      .getByRole('dialog', { name: 'Nhập lịch ICS' })
      .getByRole('status')
      .filter({ hasText: 'Đã lưu:' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  const before = await stored(page);
  await open(page, 'day');
  await expect(windowOf(page).locator('.campus-day-timeline > li')).toHaveCount(
    2,
  );
  await expect(windowOf(page)).toContainText('B4.10');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
  await page.screenshot({ path: info.outputPath('campus-day-mobile.png') });
  await windowOf(page).getByLabel('Ngày xem lịch').fill('2026-11-16');
  await expect(windowOf(page).locator('.campus-day-timeline > li')).toHaveCount(
    1,
  );
  await expect(
    windowOf(page).locator('.campus-day-timeline'),
  ).not.toContainText('B3.02');
  await windowOf(page).getByLabel('Ngày xem lịch').fill('2026-11-15');
  await expect(windowOf(page).locator('.campus-day-timeline > li')).toHaveCount(
    0,
  );
  expect(await stored(page)).toEqual(before);
});

test('mobile sheets leave native GIS controls reachable across viewport and theme changes', async ({
  page,
}, info) => {
  await open(page);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.appearance = value;
      document.documentElement.dataset.theme = value;
      localStorage.setItem('myuit:appearance', value);
      window.dispatchEvent(new Event('myuit:appearance-change'));
    }, theme);
    for (const width of [320, 360, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const sheet = await windowOf(page).boundingBox();
      const tools = await mapOf(page).locator('.gis-navbar').boundingBox();
      expect(sheet).not.toBeNull();
      expect(tools).not.toBeNull();
      if (width < 768)
        expect(tools!.y + tools!.height).toBeLessThanOrEqual(sheet!.y);
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
      for (const button of await windowOf(page)
        .locator('.glass-titlebar button')
        .all()) {
        const box = await button.boundingBox();
        expect(box!.width).toBeGreaterThanOrEqual(44);
        expect(box!.height).toBeGreaterThanOrEqual(40);
      }
      await page.screenshot({
        path: info.outputPath(`services-${width}-${theme}.png`),
      });
    }
  }
  await page.setViewportSize({ width: 390, height: 520 });
  await windowOf(page).getByRole('searchbox').fill('ctsv');
  await expect(windowOf(page).getByRole('searchbox')).toBeFocused();
  await expect(
    windowOf(page).getByRole('button', { name: 'Đóng cửa sổ' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await mapOf(page)
    .getByRole('textbox', { name: 'Tìm phòng hoặc địa điểm' })
    .fill('A101');
  await mapOf(page)
    .locator('#search-input')
    .getByRole('button')
    .filter({ hasText: 'A101' })
    .click();
  await expect(mapOf(page).locator('.gis-room-dialog')).toContainText('A101');
  await expect(windowOf(page)).toHaveCount(0);
});

test('synthesized two-finger touch zoom works after minimizing a mobile workspace', async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await windowOf(page).getByRole('button', { name: 'Thu nhỏ cửa sổ' }).click();
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 2,
  });
  const radius = () =>
    mapOf(page)
      .locator('model-viewer')
      .evaluate((el) => {
        const view = el as unknown as {
          jumpCameraToGoal(): void;
          getCameraOrbit(): { radius: number };
        };
        view.jumpCameraToGoal();
        return view.getCameraOrbit().radius;
      });
  const before = await radius();
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 155, y: 360, id: 1 },
      { x: 235, y: 360, id: 2 },
    ],
  });
  for (let step = 1; step <= 8; step++)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { x: 155 - step * 6, y: 360, id: 1 },
        { x: 235 + step * 6, y: 360, id: 2 },
      ],
    });
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect.poll(radius).not.toBe(before);
  await info.attach('touch-zoom-observation', {
    body: JSON.stringify({
      before,
      after: await radius(),
      environment: 'Chromium CDP synthesized touch, not physical hardware',
    }),
    contentType: 'application/json',
  });
  await session.detach();
});
