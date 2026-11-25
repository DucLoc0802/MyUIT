import { test, expect, chromium, type Page } from '@playwright/test';
import { readFile, mkdtemp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { CURRENT_RELEASE } from '../src/config/release-notes';
const fixture = new URL(
  '../src/lib/fixtures/uit-portal-2026.ics',
  import.meta.url,
);
async function records(page: Page, store = 'events') {
  return page.evaluate(
    (name) =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1');
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction(name),
            r = tx.objectStore(name).getAll();
          tx.oncomplete = () => {
            db.close();
            resolve(r.result);
          };
          tx.onabort = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      }),
    store,
  );
}
async function importPortal(page: Page, name = 'TKB_HK1_2026-2027.ics') {
  await page
    .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
    .click();
  const file = page.getByLabel('Chọn tệp .ics', { exact: true });
  await expect(file).toBeEnabled();
  await file.setInputFiles({
    name,
    mimeType: 'text/calendar',
    buffer: await readFile(fixture),
  });
  const dialog = page.getByRole('dialog', {
    name: 'Nhập lịch ICS',
    exact: true,
  });
  await expect(
    dialog.getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toBeVisible();
  await expect(
    dialog.getByText('Xem trước và phân loại', { exact: false }),
  ).toHaveCount(0);
  return dialog;
}
async function cacheStatus(page: Page, type = 'CHECK_OFFLINE') {
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), {
      timeout: 20000,
    })
    .toBe(true);
  return page.evaluate(async (type) => {
    return new Promise<{ ready: boolean; version: string; missing: number }>(
      (resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error('Offline status message timed out')),
          10000,
        );
        const channel = new MessageChannel();
        channel.port1.onmessage = (e) => {
          clearTimeout(timeout);
          channel.port1.close();
          resolve(e.data);
        };
        navigator.serviceWorker.controller!.postMessage({ type }, [
          channel.port2,
        ]);
      },
    );
  }, type);
}

test('Portal one-click import shows nine classes in week and month; renamed reimport and reload retain exact source', async ({
  page,
}, info) => {
  await page.goto('/calendar?date=2026-11-09');
  let dialog = await importPortal(page);
  await expect(
    dialog.getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toContainText('thêm 9');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  const cards = page.locator('.personal-period-table [data-section]');
  await expect(cards).toHaveCount(9);
  await expect(
    page.locator('.personal-period-table [data-section="IS207.R11.2"]'),
  ).toBeVisible();
  await expect(page.locator('.personal-period-table')).not.toContainText(
    'Lớp học nhập tay',
  );
  expect((await cards.allTextContents()).join('\n')).not.toMatch(
    /Portal UIT|ICS|Lớp học|suy luận|Chưa rõ/,
  );
  for (const [code, period, room, lecturer] of [
    ['SS003.R18', 'Tiết 4–5', 'B1.14', 'TS Phạm Thị Thu Hương'],
    ['SS010.R15', 'Tiết 6–7', 'B9.02', 'ThS Trần Thị Châu'],
    ['PE231.R117', 'Tiết 9–10', 'Sanbongro', 'Bùi Hoàng Phúc'],
  ]) {
    const card = page.locator(
      `.personal-period-table [data-section="${code}"]`,
    );
    await expect(card.locator('.portal-meeting')).toHaveText(period!);
    await expect(card.locator('.portal-room')).toHaveText(room!);
    await expect(card.locator('.portal-lecturer')).toHaveText(lecturer!);
    await expect(card.locator('.portal-lecturer')).toBeVisible();
  }
  await expect(
    page.locator('[data-section="SE373.R11"] .portal-lecturer'),
  ).toHaveText('Ngô Ngọc Đăng Khoa, Phạm Hoàng Hải, TS Đỗ Trọng Hợp');
  const clipped = await cards.evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const card = node.getBoundingClientRect();
      const cell = node.closest('td')!.getBoundingClientRect();
      if (card.top < cell.top - 1 || card.bottom > cell.bottom + 1)
        return [`${node.getAttribute('data-section')}: outside cell`];
      return [...node.children]
        .filter((child) => {
          const rect = child.getBoundingClientRect();
          return (
            rect.top < card.top - 1 ||
            rect.bottom > card.bottom + 1 ||
            rect.left < card.left - 1 ||
            rect.right > card.right + 1
          );
        })
        .map(
          (child) => `${node.getAttribute('data-section')}: ${child.className}`,
        );
    }),
  );
  expect(clipped).toEqual([]);
  const ids = await records(page);
  await page.screenshot({
    path: info.outputPath('portal-week.png'),
    fullPage: true,
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(
    page.locator('[data-section="SS003.R18"] .portal-lecturer'),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath('portal-week-dark.png'),
    fullPage: true,
  });
  await page
    .locator('.personal-period-table [data-section="IS207.R11.2"]')
    .click();
  dialog = page.getByRole('dialog', { name: 'Chi tiết và chỉnh sửa' });
  await expect(dialog).toContainText('Lớp học · Portal UIT · ICS');
  await expect(dialog).toContainText('Cách 2 tuần');
  await expect(dialog).toContainText('chưa xác minh hình thức chính thức');
  await expect(dialog.getByRole('textbox', { name: 'Tiêu đề', exact: true })).toHaveValue(
    'Phát triển ứng dụng web (IS207.R11.2)',
  );
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  for (const date of [
    '2026-11-09',
    '2026-11-10',
    '2026-11-11',
    '2026-11-12',
    '2026-11-13',
  ]) {
    await expect(
      page.locator(`[data-date="${date}"] .month-event-chip`),
    ).toHaveCount(date === '2026-11-11' ? 1 : 2);
  }
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  await page
    .getByRole('button', { name: 'Khoảng thời gian sau', exact: true })
    .click();
  await expect(cards).toHaveCount(8);
  await expect(page.locator('[data-section="IS207.R11.2"]')).toHaveCount(0);
  await page.reload();
  dialog = await importPortal(page, 'renamed-portal.ics');
  await expect(
    dialog.getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toContainText('thêm 0, cập nhật 0, bỏ qua 9');
  expect(await records(page)).toEqual(ids);
});

test('Portal one-period source cards wrap all source details without hiding or clipping', async ({
  page,
}, info) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/calendar?date=2026-11-09');
  await page
    .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
    .click();
  const file = page.getByLabel('Chọn tệp .ics', { exact: true });
  await expect(file).toBeEnabled();
  // Synthetic duration variation exercises the one-period layout; the real
  // fixture/import regression above remains byte-for-byte unchanged.
  const raw = (await readFile(fixture, 'utf8'))
    .replace('Tiết 9-10', 'Tiết 9')
    .replace('DTEND:20260911T170000', 'DTEND:20260911T161000');
  await file.setInputFiles({
    name: 'synthetic-one-period.ics',
    mimeType: 'text/calendar',
    buffer: Buffer.from(raw),
  });
  await expect(
    page.getByRole('dialog').getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toContainText('thêm 9');
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  const card = page.locator('[data-section="PE231.R117"]');
  await expect(card.locator('.portal-meeting')).toHaveText('Tiết 9');
  await expect(card.locator('.portal-room')).toHaveText('Sanbongro');
  await expect(card.locator('.portal-lecturer')).toHaveText('Bùi Hoàng Phúc');
  expect(
    await card.evaluate((node) => {
      const box = node.getBoundingClientRect(),
        cell = node.closest('td')!.getBoundingClientRect();
      return (
        [...node.children].every((child) => {
          const part = child.getBoundingClientRect();
          return part.top >= box.top - 1 && part.bottom <= box.bottom + 1;
        }) &&
        box.top >= cell.top - 1 &&
        box.bottom <= cell.bottom + 1
      );
    }),
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath('portal-one-period-dark.png'),
    fullPage: true,
  });
});

test('offline cold browser restart loads principal routes, comparison, parsers and durable local editing', async ({}, info) => {
  test.skip(
    info.project.name !== 'desktop',
    'One isolated persistent Chromium profile covers the actual browser restart. Android installation remains a separate manual check.',
  );
  test.setTimeout(180000);
  // Chromium's persistent storage fails on deeply nested Windows profile paths.
  // Use a short, unique agent-owned profile; never reuse the owner's browser.
  await mkdir(resolve('../.tools'), { recursive: true });
  const directory = await mkdtemp(resolve('../.tools/pwa-'));
  // After a persistent restart Chromium's SW target can retain real network
  // access despite page-level offline emulation. Also cut the origin connection.
  let networkAvailable = true;
  const server = createServer(async (request, response) => {
    if (!networkAvailable) {
      request.socket.destroy();
      return;
    }
    try {
      const upstream = await fetch(
        (info.project.use.baseURL ?? 'http://127.0.0.1:3410') + request.url,
      );
      const headers = Object.fromEntries(
        [...upstream.headers].filter(
          ([key]) =>
            ![
              'content-encoding',
              'content-length',
              'transfer-encoding',
              'connection',
            ].includes(key),
        ),
      );
      response.writeHead(upstream.status, headers);
      response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      response.writeHead(502);
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('Missing offline origin');
  const origin = `http://127.0.0.1:${address.port}`;
  const errors: string[] = [];
  let context = await chromium.launchPersistentContext(directory, {
    headless: true,
  });
  const prepare = async () => {
    context.setDefaultTimeout(10000);
    context.setDefaultNavigationTimeout(15000);
    await context.addInitScript((id) => {
      localStorage.setItem(
        'myuit:release-notes:v1',
        JSON.stringify({ version: 1, suppressed: [id] }),
      );
      localStorage.setItem(
        'myuit:seasonal:v1',
        JSON.stringify({
          version: 1,
          mode: 'off',
          snowfall: false,
          mascot: false,
        }),
      );
    }, CURRENT_RELEASE.id);
  };
  try {
    await prepare();
    let page = context.pages()[0]!;
    await page.goto(origin + '/');
    await expect(page.locator('.data-loading-overlay')).toBeHidden();
    expect((await cacheStatus(page)).ready).toBe(true);
    const manifest = await (
      await page.request.get(origin + '/manifest.webmanifest')
    ).json();
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('myuit_local_v1');
          open.onsuccess = () => {
            const db = open.result,
              tx = db.transaction(
                ['registration_plans', 'timetable_imports', 'events'],
                'readwrite',
              );
            const sections = ['SYN001.R11', 'SYN002.R11'].map(
              (code, index) => ({
                code,
                courseCode: code.split('.')[0],
                name: 'Môn kiểm thử ' + index,
                format: 'LT',
                theoryCode: '',
                lecturer: '',
                credits: '3',
                semester: '1',
                academicYear: '2026',
                startDate: '2026-11-09',
                endDate: '2026-11-29',
                weekInterval: 1,
                scheduleStatus: 'fixed',
                issues: [],
                meetings: [
                  {
                    weekday: index + 1,
                    start: '13:00',
                    end: '13:45',
                    periods: [6],
                    location: '',
                  },
                ],
              }),
            );
            tx.objectStore('timetable_imports').put({
              id: 'offline-catalog',
              fileName: 'synthetic.xlsx',
              importedAt: '2026-11-19T00:00:00Z',
              sections,
            });
            for (const [index, title] of [
              'Ngoại tuyến A',
              'Ngoại tuyến B',
            ].entries())
              tx.objectStore('registration_plans').put({
                id: 'offline-' + index,
                title,
                importId: 'offline-catalog',
                selectedCodes: [sections[index]!.code],
                createdAt: '2026-11-19T00:00:00Z',
                updatedAt: '2026-11-19T00:00:00Z',
              });
            tx.objectStore('events').put({
              id: 'offline-exam',
              title: 'Lịch thi đã lưu',
              date: '2026-11-09',
              start: '19:00',
              end: '20:00',
              location: '',
              category: 'personal',
              kind: 'exam',
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
          open.onerror = () => reject(open.error);
        }),
    );
    // Close the entire browser, not just the tab; the fresh process starts offline.
    await context.close();
    networkAvailable = false;
    context = await chromium.launchPersistentContext(directory, {
      headless: true,
    });
    context.setDefaultTimeout(10000);
    context.setDefaultNavigationTimeout(15000);
    await context.setOffline(true);
    page = context.pages()[0]!;
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(origin + manifest.start_url + '?source=installed');
    await expect(page.locator('.campus-frame')).toHaveCount(0);
    await expect(
      page.getByRole('heading', {
        name: 'Kế hoạch hôm nay là gì?',
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText('Ngoại tuyến', { exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page
          .getByAltText('Logo UIT')
          .first()
          .evaluate((node) => (node as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    expect((await cacheStatus(page)).ready).toBe(true);
    const routes = [
      ['/calendar', 'Lịch của tôi'],
      ['/registration-plans', 'Đăng ký học phần'],
      ['/academic', 'Kế hoạch học tập'],
      ['/goals', 'Mục tiêu học tập'],
      ['/courses', 'Tra cứu môn học'],
      ['/settings', 'Cài đặt'],
    ] as const;
    for (const [path, label] of routes) {
      await page
        .getByRole('link', { name: label, exact: true })
        .first()
        .click();
      await expect(page).toHaveURL(new RegExp(path + '$'));
      await expect(page.locator('.data-loading-overlay')).toBeHidden();
      await expect(page.locator('#main')).not.toBeEmpty();
      await expect(
        page.getByRole('heading', { name: label, exact: true }).first(),
      ).toBeVisible();
    }
    await page.goto(origin + '/registration-plans');
    await page
      .getByRole('button', { name: 'So sánh phương án', exact: true })
      .click();
    await expect(
      page.getByRole('table', { name: 'So sánh sáu chỉ số' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Đóng', exact: true }).click();
    await page.goto(origin + '/calendar?date=2026-11-09');
    let dialog = await importPortal(page);
    await expect(
      dialog.getByRole('status').filter({ hasText: 'Đã lưu:' }),
    ).toContainText('thêm 9');
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
    await page.getByRole('button', { name: 'Tuần', exact: true }).click();
    await expect(
      page.locator('.personal-period-table [data-section]'),
    ).toHaveCount(9);
    await page.locator('[data-section="IS207.R11.2"]').click();
    dialog = page.getByRole('dialog', { name: 'Chi tiết và chỉnh sửa' });
    await dialog
      .getByRole('textbox', { name: 'Tiêu đề', exact: true })
      .fill('Buổi thực hành đã sửa offline');
    await dialog
      .getByRole('button', { name: 'Lưu sự kiện', exact: true })
      .click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(
      page.locator('.personal-period-table [data-section="IS207.R11.2"]'),
    ).toHaveCount(1);
    await page.locator('[data-section="IS207.R11.2"]').click();
    await expect(page.getByRole('textbox', { name: 'Tiêu đề', exact: true })).toHaveValue(
      'Buổi thực hành đã sửa offline',
    );
    await page.getByRole('button', { name: 'Đóng', exact: true }).click();
    expect(await records(page)).toHaveLength(10);
    await page.goto(origin + '/registration-plans');
    await page.getByRole('button', { name: 'Đổi tệp', exact: true }).click();
    await page
      .getByLabel('Tệp thời khóa biểu UIT')
      .setInputFiles(
        fileURLToPath(
          new URL(
            '../../contracts/fixtures/section-groups.sample.xlsx',
            import.meta.url,
          ),
        ),
      );
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.getByLabel('Tìm môn hoặc lớp').fill('PAIR001');
    await expect(
      page.getByRole('checkbox', { name: 'Chọn lớp PAIR001.R11', exact: true }),
    ).toBeVisible();
    await page.goto(origin + '/goals/not-previously-opened');
    await expect(page).toHaveURL(/\/goals\?offline-unavailable=1$/);
    await expect(
      page.getByText('Trang chi tiết này chưa được tải', { exact: false }),
    ).toBeVisible();
    networkAvailable = true;
    await context.setOffline(false);
    await page.goto(origin + '/settings');
    await expect(
      page.getByText('Sẵn sàng sử dụng ngoại tuyến', { exact: false }),
    ).toBeVisible();
    expect(errors).toEqual([]);
    await page.screenshot({
      path: info.outputPath('offline-settings.png'),
      fullPage: true,
    });
  } finally {
    await context.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('offline study opens cold and saves tasks and notes across reloads', async ({ page, context }) => {
  await page.goto('/settings');
  await expect.poll(async () => (await cacheStatus(page)).ready, { timeout: 60_000 }).toBe(true);
  await context.setOffline(true);
  await page.goto('/study');
  const study = page.locator('.study-workspace');
  const showCreation = study.getByRole('button', { name: 'Thêm hoạt động', exact: true, expanded: false });
  if (await showCreation.isVisible()) await showCreation.click();
  await study.getByRole('textbox', { name: 'Tên hoạt động', exact: true }).fill('Đọc lại chương ba');
  await study.getByRole('button', { name: 'Thêm hoạt động', exact: true }).click();
  await expect(study.getByRole('button', { name: /Đọc lại chương ba/ })).toBeVisible();
  await study.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await study.getByRole('button', { name: 'Ghi chú mới', exact: true }).click();
  await study.getByRole('textbox', { name: 'Tiêu đề', exact: true }).fill('Ghi chú khi mất mạng');
  await study.getByRole('textbox', { name: 'Nội dung', exact: true }).fill('Dòng đầu\nDòng hai');
  await study.getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(study.locator('.study-note-text')).toHaveText('Dòng đầu\nDòng hai');
  await page.reload();
  await expect(study.getByRole('button', { name: /Đọc lại chương ba/ })).toBeVisible();
  await study.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
  await expect(study.getByRole('button', { name: /Ghi chú khi mất mạng/ })).toBeVisible();
});

test('overview opens offline from the saved homepage setting without a GIS request', async ({
  page,
  context,
  isMobile,
}) => {
  await page.goto('/settings');
  await expect.poll(async () => (await cacheStatus(page)).ready, { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => localStorage.setItem('myuit.home-presentation.v1', 'overview'));
  const gisRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/gis/')) gisRequests.push(request.url());
  });
  await context.setOffline(true);
  await page.goto('/');
  await expect(page.locator('.app-shell .overview-hero')).toBeVisible();
  await expect(page.locator('.campus-frame')).toHaveCount(0);
  if (isMobile)
    await page.getByRole('button', { name: 'Mở điều hướng', exact: true }).click();
  const navigation = isMobile
    ? page.getByRole('dialog', { name: 'Điều hướng MyUIT', exact: true })
    : page.locator('.desktop-sidebar');
  await navigation
    .getByRole('link', { name: 'Không gian học tập', exact: true })
    .click();
  await expect(page).toHaveURL(/\/study$/);
  await expect(page.getByRole('tab', { name: 'Công việc', exact: true })).toBeVisible();
  expect(gisRequests).toEqual([]);
});

test('PWA readiness detects an evicted route and repairs only current-build app resources', async ({
  page,
  context,
}) => {
  await page.goto('/settings');
  expect((await cacheStatus(page)).ready).toBe(true);
  const before = await records(page, 'profile');
  await page.evaluate(async () => {
    const key = (await caches.keys()).find((k) => k.startsWith('myuit-app-'))!;
    const cache = await caches.open(key);
    await cache.delete('/calendar');
  });
  expect((await cacheStatus(page)).ready).toBe(false);
  await page.reload();
  await expect(
    page.getByText('Bộ nhớ ngoại tuyến chưa đầy đủ.', { exact: false }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Chuẩn bị ngoại tuyến', exact: true })
    .click();
  await expect(
    page.getByText('Sẵn sàng sử dụng ngoại tuyến', { exact: false }),
  ).toBeVisible();
  expect((await cacheStatus(page)).ready).toBe(true);
  expect(await records(page, 'profile')).toEqual(before);
  await context.setOffline(true);
  await page.goto('/calendar');
  await expect(
    page.getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
});

test('hosting that denies source maps still installs a complete offline application shell', async ({
  browser,
  baseURL,
}) => {
  const denied: string[] = [];
  const server = createServer(async (request, response) => {
    const path = request.url ?? '/';
    if (new URL(path, 'http://localhost').pathname.endsWith('.map')) {
      denied.push(path);
      response.writeHead(403);
      response.end('Source maps denied by host');
      return;
    }
    try {
      const upstream = await fetch((baseURL ?? 'http://127.0.0.1:3410') + path);
      const headers = Object.fromEntries(
        [...upstream.headers].filter(
          ([key]) =>
            ![
              'content-encoding',
              'content-length',
              'transfer-encoding',
              'connection',
            ].includes(key),
        ),
      );
      response.writeHead(upstream.status, headers);
      response.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      response.writeHead(502);
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('Missing proxy address');
  const origin = `http://127.0.0.1:${address.port}`;
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    expect(
      (await page.request.get(origin + '/_next/static/debug.js.map')).status(),
    ).toBe(403);
    await page.goto(origin + '/');
    expect((await cacheStatus(page)).ready).toBe(true);
    const script = await (await page.request.get(origin + '/sw.js')).text();
    expect(script.match(/const PRECACHE = ([^;]+);/)![1]).not.toContain('.map');
    expect(denied).toEqual(['/_next/static/debug.js.map']);
    await context.setOffline(true);
    await page.close();
    const cold = await context.newPage();
    await cold.goto(origin + '/');
    const announcement = cold.getByRole('dialog', { name: 'MyUIT có gì mới?' });
    await expect(announcement).toBeVisible();
    await announcement
      .getByRole('button', { name: 'Đã hiểu', exact: true })
      .click();
    await expect(cold.locator('.campus-frame')).toHaveCount(0);
    await expect(
      cold.getByRole('heading', {
        name: 'Kế hoạch hôm nay là gì?',
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await context.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
