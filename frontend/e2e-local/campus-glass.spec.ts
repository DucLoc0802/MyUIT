import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
const gis = (page: Page) => page.frameLocator('.campus-frame');
async function put(
  page: Page,
  store: string,
  records: Record<string, unknown>[],
) {
  await page.evaluate(
    async ({ store, records }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const r = indexedDB.open('myuit_local_v1', 1);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        for (const record of records) tx.objectStore(store).put(record);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      db.close();
      const channel = new BroadcastChannel('myuit_local_sync');
      channel.postMessage({ store });
      channel.close();
    },
    { store, records },
  );
}
async function openMap(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.locator('.campus-frame')).toBeVisible();
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  if (new URL(page.url()).searchParams.has('room')) {
    await expect(gis(page).locator('.gis-room-dialog')).toBeVisible({
      timeout: 45000,
    });
    await expect(page.locator('.campus-hud')).toHaveCount(0);
  } else {
    await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
  }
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
const win = (page: Page) => page.locator('.glass-window:visible');
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('myuit_local_v1', 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const names = Array.from(db.objectStoreNames);
    const output: Record<string, unknown> = {};
    for (const name of names)
      output[name] = await new Promise((resolve, reject) => {
        const r = db.transaction(name).objectStore(name).getAll();
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    db.close();
    return output;
  });
}

test('single tool closes clean modules and protects only unsaved drafts', async ({
  page,
}) => {
  await openMap(page);
  const before = await snapshot(page);
  await launch(page, 'Đăng ký học phần');
  await win(page)
    .getByLabel('Tên kế hoạch', { exact: true })
    .fill('Nháp cần giữ');
  await launch(page, 'Kế hoạch học tập');
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toContainText('thay đổi chưa lưu');
  await page
    .getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true })
    .click();
  await expect(
    win(page).getByLabel('Tên kế hoạch', { exact: true }),
  ).toHaveValue('Nháp cần giữ');
  await launch(page, 'Kế hoạch học tập');
  await page
    .getByRole('button', { name: 'Đóng và tiếp tục', exact: true })
    .click();
  await win(page).getByLabel('ĐTBCTL mục tiêu', { exact: true }).fill('6.5');
  await page.goBack();
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true })
    .click();
  await expect(
    win(page).getByLabel('ĐTBCTL mục tiêu', { exact: true }),
  ).toHaveValue('6.5');
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await launch(page, 'Mục tiêu học tập');
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Tiếp tục chỉnh sửa', exact: true })
    .click();
  await launch(page, 'Kế hoạch học tập');
  await expect(
    win(page).getByLabel('ĐTBCTL mục tiêu', { exact: true }),
  ).toHaveValue('6.5');
  await win(page)
    .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
    .click();
  await expect(
    win(page).getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
  ).toBeDisabled();
  await launch(page, 'Lịch của tôi');
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toHaveCount(0);
  await expect(page.locator('.glass-window')).toHaveCount(1);
  for (const label of [
    'Tra cứu môn học',
    'Mục tiêu học tập',
    'Cài đặt',
    'Tài liệu học tập',
    'Tổng quan',
  ]) {
    await launch(page, label);
    await expect(page.locator('.glass-window')).toHaveCount(1);
    await expect(
      page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
    ).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Đóng cửa sổ', exact: true }).click();
  await expect(page.locator('.glass-window')).toHaveCount(0);
  expect((await snapshot(page)).events).toEqual(before.events);
});

test('one controller, window operations, browser history, retained drafts and stable renderer', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let modelRequests = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/map.glb')) modelRequests++;
  });
  await openMap(page, '/campus-map?room=B4.10');
  await expect(gis(page).locator('.gis-room-dialog')).toBeVisible();
  const original = page.frames().find((f) => f.url().includes('/gis/'))!;
  await original.evaluate(async () => {
    const model = document.querySelector('model-viewer') as HTMLElement & {
      jumpCameraToGoal: () => void;
      getCameraOrbit: () => { theta: number; phi: number; radius: number };
    };
    model.setAttribute('camera-orbit', '-100deg 40deg 12m');
    await new Promise(requestAnimationFrame);
    model.jumpCameraToGoal();
  });
  await expect
    .poll(() =>
      original.evaluate(() => {
        const model = document.querySelector('model-viewer') as HTMLElement & {
          getCameraOrbit: () => { theta: number };
        };
        return model.getCameraOrbit().theta;
      }),
    )
    .toBeCloseTo((-100 * Math.PI) / 180, 6);
  const camera = await original.evaluate(() => {
    const model = document.querySelector('model-viewer') as HTMLElement & {
      getCameraOrbit: () => { theta: number; phi: number; radius: number };
    };
    const orbit = model.getCameraOrbit();
    return { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius };
  });
  const before = await snapshot(page);
  await launch(page, 'Lịch của tôi');
  await expect(win(page)).toHaveAttribute('data-module', 'calendar');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await expect(win(page)).toHaveAttribute('data-expanded', 'true');
  await expect(
    win(page).getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Khôi phục kích thước', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await expect(win(page)).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Mở điều hướng MyUIT', exact: true }),
  ).toBeFocused();
  await page
    .getByRole('navigation', { name: 'Truy cập nhanh MyUIT' })
    .getByRole('link', { name: 'Lịch học', exact: true })
    .click();
  await expect(win(page)).toHaveCount(1);
  await launch(page, 'Tra cứu môn học');
  await expect(win(page)).toHaveAttribute('data-module', 'courses');
  const search = win(page).getByRole('searchbox').first();
  await search.fill('IT001');
  await expect(search).toHaveValue('IT001');
  await launch(page, 'Mục tiêu học tập');
  await page.goBack();
  await expect(win(page)).toHaveAttribute('data-module', 'courses');
  await expect(win(page).getByRole('searchbox').first()).toHaveValue('');
  await expect(page).toHaveURL(/room=B4.10/);
  await page.goForward();
  await expect(win(page)).toHaveAttribute('data-module', 'goals');
  await page.getByRole('button', { name: 'Đóng cửa sổ', exact: true }).click();
  await expect(win(page)).toHaveCount(0);
  await expect(
    page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
  ).toHaveCount(0);
  expect(await snapshot(page)).toEqual(before);
  expect(page.frames().filter((f) => f.url().includes('/gis/'))).toHaveLength(
    1,
  );
  expect(original.isDetached()).toBe(false);
  const afterCamera = await original.evaluate(() => {
    const model = document.querySelector('model-viewer') as HTMLElement & {
      getCameraOrbit: () => { theta: number; phi: number; radius: number };
    };
    const orbit = model.getCameraOrbit();
    return { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius };
  });
  expect(afterCamera.theta).toBeCloseTo(camera.theta, 4);
  expect(afterCamera.phi).toBeCloseTo(camera.phi, 4);
  expect(afterCamera.radius).toBeCloseTo(camera.radius, 4);
  expect(modelRequests).toBe(1);
  expect(errors).toEqual([]);
  await page.screenshot({ path: info.outputPath('retained-map.png') });
});

test('observed workspace performance samples retain one WebGL renderer and one model download', async ({
  page,
}, info) => {
  let models = 0;
  const errors: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/map.glb')) models++;
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMap(page);
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const samples: Record<string, unknown>[] = [];
  async function sample(state: string) {
    const before = await session.send('Performance.getMetrics');
    // A fixed observation interval measures deltas; it is not a readiness wait.
    await page.waitForTimeout(1200);
    const after = await session.send('Performance.getMetrics');
    const get = (values: typeof after, name: string) =>
      values.metrics.find((m) => m.name === name)?.value ?? 0;
    samples.push({
      state,
      observationMs: 1200,
      jsHeapBytes: get(after, 'JSHeapUsedSize'),
      taskSeconds: get(after, 'TaskDuration') - get(before, 'TaskDuration'),
      layouts: get(after, 'LayoutCount') - get(before, 'LayoutCount'),
      styleRecalculations:
        get(after, 'RecalcStyleCount') - get(before, 'RecalcStyleCount'),
      iframes: page.frames().filter((f) => /\/gis(?:\/|[?#]|$)/.test(f.url()))
        .length,
      modelDownloads: models,
    });
  }
  await sample('hud-visible');
  await page.locator('.hud-toggle').click();
  await sample('hud-collapsed');
  await launch(page, 'Lịch của tôi');
  await sample('compact-window');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await sample('expanded-window');
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole('button', { name: 'Khôi phục kích thước', exact: true })
    .click();
  await sample('mobile-sheet');
  expect(models).toBe(1);
  expect(samples.every((sample) => sample.iframes === 1)).toBe(true);
  expect(errors).toEqual([]);
  await writeFile(
    info.outputPath('performance.json'),
    JSON.stringify(
      {
        environment:
          'Windows Chromium headless, software WebGL; no physical-device or GPU/FPS measurement',
        samples,
        errors,
      },
      null,
      2,
    ),
  );
});

test('calendar tab survives minimization and is reset when another tool replaces it', async ({
  page,
}) => {
  await openMap(page);
  await launch(page, 'Lịch của tôi');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await win(page)
    .getByRole('tab', { name: 'Lịch hoạt động', exact: true })
    .click();
  await win(page)
    .getByRole('button', { name: /Thêm hoạt động/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const field = dialog.getByRole('textbox').first();
  await field.fill('Bản nháp cần giữ');
  // Escape is the module's own existing dismissal; workspace operations are nonmodal.
  await expect(field).toHaveValue('Bản nháp cần giữ');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await launch(page, 'Mục tiêu học tập');
  await launch(page, 'Lịch của tôi');
  await page
    .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
    .click();
  await expect(
    win(page).getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
});

test('real Portal ICS feeds HUD and location actions preserve exact stored source', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-11-16T01:00:00Z') });
  await page.goto('/calendar?date=2026-11-16');
  await page
    .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
    .click();
  await page.getByLabel('Chọn tệp .ics', { exact: true }).setInputFiles({
    name: 'TKB_HK1_2026-2027.ics',
    mimeType: 'text/calendar',
    buffer: await readFile(
      new URL('../src/lib/fixtures/uit-portal-2026.ics', import.meta.url),
    ),
  });
  await expect(
    page.getByRole('dialog').getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  const stored = await snapshot(page);
  expect((stored.events as unknown[]).length).toBeGreaterThan(0);
  await openMap(page);
  await expect(page.locator('.campus-hud')).toContainText('Lịch hôm nay');
  await expect(
    page.locator('.campus-hud .next-class-status').first(),
  ).toHaveText('Lớp tiếp theo hôm nay');
  const rawBefore = (await snapshot(page)).events;
  const locate = page.getByRole('button', { name: /Định vị phòng/ }).first();
  await expect(locate).toBeVisible();
  await locate.click();
  await expect(page).toHaveURL(/room=/);
  expect((await snapshot(page)).events).toEqual(rawBefore);
});

test('verified aliases and unknown location preserve truthful GIS navigation', async ({
  page,
}) => {
  await openMap(page);
  for (const [code, path] of [
    ['B4.10', '/hotspot/B/138'],
    ['B3.02', '/hotspot/B/98'],
    ['B9.02', '/hotspot/B/105'],
    ['HTA', '/hotspot/A/16'],
    ['Sanbongro', '/hotspot/EA'],
  ] as const) {
    await page.evaluate((code) => {
      const url = new URL(location.href);
      url.searchParams.set('room', code);
      history.pushState(null, '', url.pathname + url.search);
    }, code);
    await expect
      .poll(() =>
        page
          .frames()
          .find((f) => f.url().includes('/gis/'))
          ?.url(),
      )
      .toContain(path);
  }
  await page.evaluate(() => {
    history.pushState(null, '', '/campus-map?room=UNKNOWN42');
  });
  await expect(page.locator('.campus-message')).toContainText('UNKNOWN42');
  await expect(page.locator('.campus-message')).toContainText('tìm kiếm');
  await expect(gis(page).locator('.gis-room-dialog')).toHaveCount(0);
});

test('live stored teaching, unfinished deadlines, goals and calendar location preserve module drafts', async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date('2026-11-16T01:00:00Z') });
  await openMap(page);
  const current = {
    id: 'campus-current',
    title: 'Lập trình tại campus',
    date: '2026-11-16',
    start: '07:30',
    end: '09:00',
    location: 'B4.10',
    category: 'class',
    kind: 'teaching',
    timezone: 'Asia/Ho_Chi_Minh',
    schemaVersion: 2,
  };
  const future = {
    ...current,
    id: 'campus-future',
    title: 'Buổi học tiếp theo',
    start: '10:00',
    end: '11:00',
    location: 'UNKNOWN42',
  };
  const deadline = {
    ...current,
    id: 'campus-due',
    title: 'Nộp bài campus',
    kind: 'deadline',
    category: 'personal',
    date: '2026-11-17',
    start: '23:59',
    end: '23:59',
  };
  const completed = {
    ...deadline,
    id: 'campus-completed',
    title: 'Bài đã hoàn thành',
    completedAt: '2026-11-15T01:00:00Z',
  };
  await put(page, 'events', [current, future, deadline, completed]);
  await put(page, 'goals', [
    {
      id: 'campus-goal',
      title: 'Ôn Java mỗi ngày',
      description: '',
      status: 'active',
      startDate: '2026-11-01',
      endDate: '2026-12-01',
      reminder: false,
      color: 'blue',
      entries: [
        {
          date: '2026-11-15',
          checkedIn: true,
          note: 'Ghi chú hôm qua',
          rating: null,
        },
        {
          date: '2026-11-16',
          checkedIn: false,
          note: 'Giữ ghi chú hôm nay',
          rating: 8,
        },
      ],
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ]);
  const hud = page.locator('.campus-hud');
  await expect(hud).toContainText('Lịch hôm nay · 2');
  await expect(hud.locator('.hud-row').first()).toContainText('Đang học');
  await expect(hud).toContainText('Sắp đến hạn · 1');
  await expect(hud).not.toContainText('Bài đã hoàn thành');
  await expect(hud).toContainText('Ôn Java mỗi ngày');
  await hud
    .getByRole('button', { name: 'Điểm danh hôm nay', exact: true })
    .click();
  await expect(
    hud.getByRole('button', { name: 'Đã điểm danh hôm nay', exact: true }),
  ).toBeDisabled();
  const toastBox = await page.locator('.toast').boundingBox(),
    dockBox = await page.locator('.campus-dock').boundingBox();
  expect(toastBox).not.toBeNull();
  expect(dockBox).not.toBeNull();
  expect(toastBox!.y + toastBox!.height).toBeLessThanOrEqual(dockBox!.y);
  const goal = (await snapshot(page)).goals as {
    status: string;
    entries: {
      date: string;
      checkedIn: boolean;
      note: string;
      rating: number;
    }[];
  }[];
  expect(goal[0]!.status).toBe('active');
  expect(goal[0]!.entries.find((e) => e.date === '2026-11-16')).toMatchObject({
    checkedIn: true,
    note: 'Giữ ghi chú hôm nay',
    rating: 8,
  });
  await put(page, 'events', [{ ...current, location: 'B3.02' }]);
  await expect(
    hud.getByRole('button', { name: 'Định vị phòng B3.02', exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: info.outputPath('populated-hud-desktop.png') });
  await hud.getByRole('button', { name: /Lập trình tại campus/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole('textbox').first();
  await input.fill('Bản nháp buổi học được giữ');
  await dialog
    .getByRole('link', { name: 'Xem phòng trên bản đồ', exact: true })
    .click();
  await expect(win(page)).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .frames()
        .find((f) => f.url().includes('/gis/'))
        ?.url(),
    )
    .toContain('/hotspot/B/98');
  await page
    .getByRole('navigation', { name: 'Truy cập nhanh MyUIT' })
    .getByRole('link', { name: 'Lịch học', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('textbox').first(),
  ).toHaveValue('Bản nháp buổi học được giữ');
  expect(
    ((await snapshot(page)).events as { id: string; title: string }[]).find(
      (e) => e.id === 'campus-current',
    )?.title,
  ).toBe('Lập trình tại campus');
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
    .click();
  await put(page, 'events', [
    { ...deadline, completedAt: '2026-11-16T02:00:00Z' },
  ]);
  await page.evaluate(() => history.pushState(null, '', '/'));
  await page.setViewportSize({ width: 390, height: 844 });
  if (
    (await page.locator('.campus-hud').getAttribute('data-collapsed')) ===
    'true'
  )
    await page.locator('.hud-toggle').click();
  await expect(hud).toContainText('Sắp đến hạn · 0');
  await expect(hud).not.toContainText('Nộp bài campus');
  await page.screenshot({ path: info.outputPath('populated-hud-mobile.png') });
});

test('single tool settings fallback and standalone routes', async ({
  page,
}) => {
  await openMap(page);
  for (const label of [
    'Đăng ký học phần',
    'Kế hoạch học tập',
    'Cài đặt',
    'Tài liệu học tập',
  ]) {
    await launch(page, label);
    await expect(page.locator('.glass-window')).toHaveCount(1);
    await expect(
      page.getByRole('dialog', { name: 'Giữ lại công việc của bạn' }),
    ).toHaveCount(0);
  }
  await launch(page, 'Cài đặt');
  await win(page)
    .getByRole('checkbox', { name: /Giao diện cửa sổ thử nghiệm/ })
    .click();
  await expect(win(page)).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Truy cập nhanh MyUIT' })
    .getByRole('link', { name: 'Lịch học', exact: true })
    .click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.locator('.campus-frame')).toHaveCount(0);
});

test('responsive glass, HUD, focused workspaces and themes', async ({
  page,
}, info) => {
  await openMap(page);
  for (const width of [1440, 1280, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((theme) => {
        localStorage.setItem('myuit:appearance', theme);
        document.documentElement.dataset.appearance = theme;
        document.documentElement.dataset.theme = theme;
        window.dispatchEvent(new Event('myuit:appearance-change'));
      }, theme);
      await page.screenshot({
        path: info.outputPath(`hud-${width}-${theme}.png`),
      });
      await launch(page, 'Lịch của tôi');
      if (width === 1440 && theme === 'light') {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(win(page)).toHaveCSS('backdrop-filter', 'none');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
      }
      const box = await win(page).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: info.outputPath(`calendar-${width}-${theme}.png`),
      });
      await page
        .getByRole('button', { name: 'Mở rộng cửa sổ', exact: true })
        .click();
      await expect(
        win(page).getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
      ).toBeVisible();
      await page.screenshot({
        path: info.outputPath(`expanded-${width}-${theme}.png`),
      });
      await page
        .getByRole('button', { name: 'Khôi phục kích thước', exact: true })
        .click();
      await page
        .getByRole('button', { name: 'Thu nhỏ cửa sổ', exact: true })
        .click();
    }
  }
});
