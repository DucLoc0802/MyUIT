import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

const gis = (page: Page) => page.locator('.campus-frame');
const overview = (page: Page) => page.locator('.app-shell');
const mapSwitch = (page: Page) =>
  page.getByRole('button', { name: 'Chuyển sang bản đồ 3D' });
const glass = (page: Page) => page.locator('.glass-window:visible');

async function prepare(page: Page) {
  await page.goto('/settings');
  await expect(page.getByText(/Sẵn sàng sử dụng ngoại tuyến/)).toBeVisible({
    timeout: 60000,
  });
}

async function openMap(page: Page) {
  await page.goto('/');
  await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
  await expect(gis(page)).toHaveCount(1);
}

async function openStudy(page: Page) {
  await page
    .locator('.campus-dock')
    .getByRole('link', { name: 'Học tập', exact: true })
    .click();
  await expect(
    glass(page).getByRole('tab', { name: 'Công việc' }),
  ).toBeVisible();
}

test('reachability rejects captive portal HTML and recovery requires explicit Map selection', async ({
  page,
}) => {
  await page.route('**/myuit-connectivity.txt', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Sign in</title>' }),
  );
  await page.goto('/');
  await expect(overview(page)).toHaveAttribute('data-connectivity', 'degraded');
  expect(await page.evaluate(() => navigator.onLine)).toBe(true);
  await expect(gis(page)).toHaveCount(0);
  await expect(mapSwitch(page)).toHaveAttribute('aria-disabled', 'true');
  await page.unroute('**/myuit-connectivity.txt');
  await expect(mapSwitch(page)).toHaveAttribute('aria-disabled', 'false', {
    timeout: 15000,
  });
  await expect(gis(page)).toHaveCount(0);
  await mapSwitch(page).click();
  await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
});

test('startup interaction in Overview wins over a delayed successful probe', async ({
  page,
}) => {
  let release!: () => void;
  let started!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requested = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.route('**/myuit-connectivity.txt', async (route) => {
    started();
    await blocked;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await requested;
  const search = page.getByRole('searchbox', {
    name: 'Tìm công cụ hoặc phòng học',
  });
  await search.click();
  await search.fill('Lịch');
  release();
  await expect(overview(page)).toHaveAttribute('data-connectivity', 'online');
  await expect(gis(page)).toHaveCount(0);
});

test('the preparation control retries registration after interrupted first setup', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const register = navigator.serviceWorker.register.bind(
      navigator.serviceWorker,
    );
    let firstAttempt = true;
    navigator.serviceWorker.register = (...args) => {
      if (!firstAttempt) return register(...args);
      firstAttempt = false;
      return Promise.reject(new Error('Simulated registration interruption'));
    };
  });
  await page.goto('/settings');
  await expect(
    page.getByText('Chưa chuẩn bị được bộ nhớ ngoại tuyến.', { exact: false }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Chuẩn bị ngoại tuyến' }).click();
  await expect(page.getByText(/Sẵn sàng sử dụng ngoại tuyến/)).toBeVisible({
    timeout: 60000,
  });
});

test('offline loss while viewing Calendar Glass opens the matching academic route', async ({
  page,
  context,
}, info) => {
  await prepare(page);
  await openMap(page);
  await page
    .locator('.campus-dock')
    .getByRole('link', { name: 'Lịch học' })
    .click();
  await expect(glass(page)).toHaveAttribute('data-module', 'calendar');
  await context.setOffline(true);
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(overview(page)).toHaveAttribute('data-connectivity', 'offline');
  await expect(gis(page)).toHaveCount(0);
  await expect(page.locator('.campus-dock')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('offline-calendar.png') });
  await context.setOffline(false);
  await expect(overview(page)).toHaveAttribute('data-connectivity', 'online');
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(gis(page)).toHaveCount(0);
});

test('an active personal note survives offline fallback and reconnection until saved', async ({
  page,
  context,
}, info) => {
  await prepare(page);
  await openMap(page);
  await openStudy(page);
  await glass(page).getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await glass(page).getByRole('button', { name: 'Ghi chú mới' }).click();
  await glass(page)
    .getByRole('textbox', { name: 'Tiêu đề', exact: true })
    .fill('Bản nháp khi mất mạng');
  const editor = glass(page).getByRole('textbox', {
    name: 'Nội dung',
    exact: true,
  });
  await editor.fill('Dòng ghi chú còn nguyên.');
  await context.setOffline(true);
  await expect(gis(page)).toHaveCount(0);
  await expect(editor).toHaveValue('Dòng ghi chú còn nguyên.');
  await expect(
    page.getByText('Bản đồ 3D đã tạm dừng', { exact: false }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('protected-note.png') });
  await context.setOffline(false);
  await expect(editor).toHaveValue('Dòng ghi chú còn nguyên.');
  await expect(gis(page)).toHaveCount(0);
  await context.setOffline(true);
  await glass(page).getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(page).toHaveURL(/\/study\?tab=notebook$/);
  await expect(overview(page)).toHaveAttribute('data-connectivity', 'offline');
  await page.getByRole('button', { name: /Bản nháp khi mất mạng/ }).click();
  await expect(page.locator('.study-note-text')).toHaveText(
    'Dòng ghi chú còn nguyên.',
  );
  const count = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('myuit_local_v1');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction('study_notes');
      const records = tx.objectStore('study_notes').count();
      tx.oncomplete = () => {
        db.close();
        resolve(records.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    });
  });
  expect(count).toBe(1);
});

test('an unfinished registration plan remains editable after network loss', async ({
  page,
  context,
}) => {
  await prepare(page);
  await openMap(page);
  await page
    .locator('.campus-dock')
    .getByRole('link', { name: 'ĐKHP' })
    .click();
  const name = glass(page).getByLabel('Tên kế hoạch', { exact: true });
  await name.fill('Kế hoạch cần giữ');
  await context.setOffline(true);
  await expect(gis(page)).toHaveCount(0);
  await expect(name).toHaveValue('Kế hoạch cần giữ');
  await glass(page).getByRole('button', { name: 'Đóng cửa sổ' }).click();
  await page.getByRole('button', { name: 'Đóng và tiếp tục' }).click();
  await expect(overview(page)).toHaveAttribute('data-connectivity', 'offline');
});

test('core GLB failure offers retry and academic recovery while origin is reachable', async ({
  page,
}) => {
  await page.route('**/map.glb', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Thử tải lại' })).toBeVisible({
    timeout: 45000,
  });
  await expect(
    page.getByText(/Chưa tải được tài nguyên Bản đồ 3D/),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Mở tổng quan học tập' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(overview(page)).toHaveAttribute('data-connectivity', 'online');
});

test('mobile dark Overview communicates map availability with a visible keyboard-accessible drawer', async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await prepare(page);
  await context.setOffline(true);
  await page.goto('/');
  await expect(mapSwitch(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(
    page.getByText('Bản đồ 3D cần kết nối Internet.', { exact: false }),
  ).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 320);
  await page.screenshot({
    path: info.outputPath('offline-overview-mobile-dark.png'),
  });
  const drawerToggle = page.getByRole('button', {
    name: 'Mở điều hướng',
    exact: true,
  });
  await drawerToggle.press('Enter');
  await page.getByRole('button', { name: 'Giới thiệu tác giả' }).press('Enter');
  await expect(
    page.getByRole('dialog', { name: 'Giới thiệu tác giả' }),
  ).toBeVisible();
  await expect(
    page.locator('.author-overlay, .navigation-overlay'),
  ).toHaveCount(1);
  await expect(page.locator('.mobile-drawer')).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath('offline-authors-mobile-dark.png'),
  });
  await page.keyboard.press('Escape');
  await expect(drawerToggle).toBeFocused();
});

test('pending IndexedDB completion keeps the editor mounted until the local write settles', async ({
  page,
  context,
}) => {
  await prepare(page);
  await openMap(page);
  await openStudy(page);
  const showForm = glass(page).getByRole('button', {
    name: 'Thêm hoạt động',
    exact: true,
    expanded: false,
  });
  if (await showForm.isVisible()) await showForm.click();
  await glass(page)
    .getByRole('textbox', { name: 'Tên hoạt động', exact: true })
    .fill('Giao dịch đang lưu');
  await page.evaluate(() => {
    const prototype = IDBTransaction.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(
      prototype,
      'oncomplete',
    )!;
    Object.defineProperty(prototype, 'oncomplete', {
      ...descriptor,
      set(this: IDBTransaction, listener: ((event: Event) => void) | null) {
        if (
          listener &&
          this.mode === 'readwrite' &&
          this.objectStoreNames.contains('study_tasks')
        ) {
          descriptor.set!.call(this, (event: Event) => {
            document.addEventListener(
              'myuit-test-settle-write',
              () => listener.call(this, event),
              { once: true },
            );
            document.documentElement.dataset.heldStudyWrite = 'true';
          });
        } else descriptor.set!.call(this, listener);
      },
    });
  });
  await glass(page)
    .getByRole('button', { name: 'Thêm hoạt động', exact: true })
    .click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-held-study-write',
    'true',
  );
  await context.setOffline(true);
  await expect(gis(page)).toHaveCount(0);
  await expect(glass(page)).toHaveAttribute('data-module', 'study');
  await page.evaluate(() =>
    document.dispatchEvent(new Event('myuit-test-settle-write')),
  );
  await expect(page).toHaveURL(/\/study$/);
  await expect(
    page.getByRole('button', { name: /Giao dịch đang lưu/ }),
  ).toHaveCount(1);
});

test('Academic Planner keeps target grade edits alive during offline transition', async ({
  page,
  context,
}) => {
  await prepare(page);
  await openMap(page);
  await page
    .locator('.campus-dock')
    .getByRole('link', { name: 'Kế hoạch', exact: true })
    .click();
  const target = glass(page).getByLabel('ĐTBCTL mục tiêu', { exact: true });
  await target.fill('8');
  await context.setOffline(true);
  await expect(gis(page)).toHaveCount(0);
  await expect(target).toHaveValue('8');
  await glass(page)
    .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
    .click();
  await expect(page).toHaveURL(/\/academic$/);
  await expect(page.getByLabel('ĐTBCTL mục tiêu', { exact: true })).toHaveValue(
    '8',
  );
});
