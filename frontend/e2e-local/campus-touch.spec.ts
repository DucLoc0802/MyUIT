import { test, expect, type Page } from '@playwright/test';
const gis = (page: Page) =>
  page.frameLocator('iframe[title="Bản đồ UIT iMap"]');
async function open(page: Page) {
  await page.goto('/');
  await expect(gis(page).locator('model-viewer')).toBeAttached({
    timeout: 45000,
  });
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  return page.frames().find((f) => /\/gis(?:[/?]|$)/.test(f.url()))!;
}
test('mobile synthesized touch rotates the real model; unavailable panorama and room stay readable', async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const frame = await open(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: 1,
  });
  const drag = async () => {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 120, y: 350 }],
    });
    for (let i = 1; i <= 8; i++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: 120 + i * 14, y: 350 + i * 2 }],
      });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  };
  const orbit = () =>
    frame.evaluate(() => {
      const m = document.querySelector('model-viewer') as HTMLElement & {
        getCameraOrbit: () => { theta: number };
        jumpCameraToGoal: () => void;
      };
      m.jumpCameraToGoal();
      return m.getCameraOrbit().theta;
    });
  const before = await orbit();
  await drag();
  await expect.poll(orbit).not.toBe(before);
  await gis(page)
    .getByRole('button', { name: 'Xem 360°', exact: true })
    .click();
  await gis(page)
    .getByRole('button', { name: 'Mở ảnh 360° tại Cổng A', exact: true })
    .click();
  await expect(
    gis(page).getByText('Chế độ tham quan 360° chưa khả dụng.'),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath('panorama-unavailable-mobile.png'),
  });
  await gis(page)
    .getByRole('button', { name: 'Quay lại bản đồ 3D', exact: true })
    .click();
  await gis(page)
    .getByRole('textbox', { name: 'Tìm phòng hoặc địa điểm' })
    .fill('B4.10');
  await gis(page)
    .locator('#search-input')
    .getByRole('button')
    .filter({ hasText: 'B4.10' })
    .click();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('Tầng 4');
  await page.screenshot({ path: info.outputPath('room-mobile.png') });
  await cdp.detach();
});
test('remaining GIS tools open and the ordinary teaching detail links without writing events', async ({
  page,
}) => {
  await open(page);
  await gis(page).getByRole('button', { name: 'Về UIT', exact: true }).click();
  await expect(gis(page).getByRole('dialog')).toBeVisible();
  await gis(page).getByRole('button', { name: 'Đóng', exact: true }).click();
  await gis(page)
    .getByRole('button', { name: 'Tuyến xe', exact: true })
    .click();
  await expect(
    gis(page).getByRole('heading', { name: 'Tuyến đường & Di chuyển' }),
  ).toBeVisible();
  await gis(page).getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(
    gis(page).getByRole('button', { name: 'Hướng dẫn', exact: true }),
  ).toBeEnabled({ timeout: 12000 });
  await gis(page)
    .getByRole('button', { name: 'Hướng dẫn', exact: true })
    .click();
  await expect(gis(page).locator('.driver-popover')).toBeVisible();
  await page.goto('/calendar?date=2026-11-20');
  await expect(page.locator('h1')).toBeVisible();
  const event = {
    id: 'campus-ordinary-fixture',
    title: 'Lớp kiểm thử bản đồ',
    kind: 'teaching',
    category: 'class',
    date: '2026-11-20',
    start: '07:30',
    end: '09:05',
    location: 'B4.10',
    timezone: 'Asia/Ho_Chi_Minh',
  };
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('myuit_local_v1');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise<void>((res, rej) => {
      const tx = db.transaction('events', 'readwrite');
      tx.objectStore('events').put(value);
      tx.oncomplete = () => res();
      tx.onabort = () => rej(tx.error);
    });
    db.close();
  }, event);
  await page.reload();
  await page
    .getByRole('button', { name: /Lớp kiểm thử bản đồ/ })
    .first()
    .click();
  await page.getByRole('link', { name: 'Xem phòng trên bản đồ' }).click();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10', {
    timeout: 45000,
  });
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res) => {
      const r = indexedDB.open('myuit_local_v1');
      r.onsuccess = () => res(r.result);
    });
    const value = await new Promise((res) => {
      const r = db
        .transaction('events')
        .objectStore('events')
        .get('campus-ordinary-fixture');
      r.onsuccess = () => res(r.result);
    });
    db.close();
    return value;
  });
  expect(stored).toEqual(event);
});
