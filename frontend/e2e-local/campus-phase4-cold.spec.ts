import { chromium, expect, test, type Page } from '@playwright/test';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CURRENT_RELEASE } from '../src/config/release-notes';

test.use({ trace: 'off', serviceWorkers: 'allow' });

const preference = 'myuit.home-presentation.v1';
const gis = (page: Page) => page.locator('.campus-frame');
const overview = (page: Page) => page.locator('.app-shell');
const mapSwitch = (page: Page) =>
  page.getByRole('button', { name: 'Chuyển sang bản đồ 3D' });

async function prepare(page: Page) {
  await page.goto('/settings');
  const ready = page.getByText(/Sẵn sàng sử dụng ngoại tuyến/);
  const failure = page.getByText(
    /Chưa chuẩn bị được bộ nhớ ngoại tuyến|Chưa tải đủ tài nguyên ngoại tuyến/,
  );
  await expect(ready.or(failure)).toBeVisible({ timeout: 60000 });
  if (await failure.isVisible()) {
    await page.getByRole('button', { name: 'Chuẩn bị ngoại tuyến' }).click();
  }
  await expect(ready).toBeVisible({
    timeout: 60000,
  });
}

test('cold offline profile preserves Map preference and saved academic edits across browser restarts', async ({
  baseURL,
}, info) => {
  test.setTimeout(150000);
  const profile = await mkdtemp(join(tmpdir(), 'myuit-phase4-'));
  const start = () =>
    chromium.launchPersistentContext(profile, {
      baseURL,
      serviceWorkers: 'allow',
      viewport: { width: 1380, height: 860 },
      args: ['--enable-unsafe-swiftshader'],
    });
  let context = await start();
  const gisRequests: string[] = [];
  try {
    await context.addInitScript((release) => {
      localStorage.setItem(
        'myuit:release-notes:v1',
        JSON.stringify({ version: 1, suppressed: [release] }),
      );
    }, CURRENT_RELEASE.id);
    let page = context.pages()[0]!;
    await prepare(page);
    await page.goto('/study');
    await page
      .getByRole('textbox', { name: 'Tên hoạt động', exact: true })
      .fill('Đã lưu lúc có mạng');
    await page
      .getByRole('button', { name: 'Thêm hoạt động', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: /Đã lưu lúc có mạng/ }),
    ).toBeVisible();
    await page.evaluate((key) => localStorage.setItem(key, 'map'), preference);
    const cache = await page.evaluate(async () => {
      const name = (await caches.keys()).find((key) =>
        key.startsWith('myuit-app-'),
      )!;
      const storage = await caches.open(name);
      const entries = await storage.keys();
      const sizes = await Promise.all(
        entries.map(
          async (request) =>
            (await (await storage.match(request))!.arrayBuffer()).byteLength,
        ),
      );
      return {
        name,
        entries: entries.length,
        payloadBytes: sizes.reduce((sum, bytes) => sum + bytes, 0),
        gisEntries: entries.filter((item) =>
          new URL(item.url).pathname.startsWith('/gis/'),
        ).length,
      };
    });
    expect(cache.gisEntries).toBe(0);
    await context.close();

    context = await start();
    await context.setOffline(true);
    page = context.pages()[0]!;
    const watch = (request: { url(): string }) => {
      if (/\/gis(?:\/|$)|\.glb(?:\?|$)/.test(new URL(request.url()).pathname))
        gisRequests.push(request.url());
    };
    context.on('request', watch);
    await page.goto('/');
    await expect(overview(page)).toHaveAttribute(
      'data-connectivity',
      'offline',
    );
    await expect(gis(page)).toHaveCount(0);
    expect(
      await page.evaluate((key) => localStorage.getItem(key), preference),
    ).toBe('map');
    await page.screenshot({ path: info.outputPath('cold-overview.png') });

    const links = [
      ['Lịch của tôi', '/calendar'],
      ['Đăng ký học phần', '/registration-plans'],
      ['Kế hoạch học tập', '/academic'],
      ['Tra cứu môn học', '/courses'],
      ['Mục tiêu học tập', '/goals'],
      ['Tài liệu học tập', '/study-resources'],
      ['Cài đặt', '/settings'],
      ['Không gian học tập', '/study'],
    ];
    for (const [label, href] of links) {
      await page
        .locator('.desktop-sidebar')
        .getByRole('link', { name: label, exact: true })
        .click();
      await expect(page).toHaveURL(baseURL + href!);
      await expect(overview(page)).toHaveAttribute(
        'data-connectivity',
        'offline',
      );
    }
    await page.goBack();
    await expect(page).toHaveURL(/\/settings$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/study$/);
    const task = page.getByRole('textbox', {
      name: 'Tên hoạt động',
      exact: true,
    });
    await expect(
      page.getByRole('button', { name: /Đã lưu lúc có mạng/ }),
    ).toBeVisible();
    await task.fill('Công việc từ phiên lạnh');
    await page
      .getByRole('button', { name: 'Thêm hoạt động', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: /Công việc từ phiên lạnh/ }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Công việc từ phiên lạnh/ }),
    ).toBeVisible();
    await page.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
    await page.getByRole('button', { name: 'Ghi chú mới' }).click();
    await page
      .getByRole('textbox', { name: 'Tiêu đề', exact: true })
      .fill('Ghi chú từ phiên lạnh');
    await page
      .getByRole('textbox', { name: 'Nội dung', exact: true })
      .fill('Tạo trước khi nối mạng.');
    await page.getByRole('button', { name: 'Xong', exact: true }).click();
    await expect(page.locator('.study-note-text')).toHaveText(
      'Tạo trước khi nối mạng.',
    );
    for (const format of ['Tải TXT', 'Tải Markdown']) {
      await page
        .getByRole('button', { name: 'Xuất ghi chú này', exact: true })
        .click();
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: format, exact: true }).click();
      expect(
        await readFile((await (await download).path())!, 'utf8'),
      ).toContain('Tạo trước khi nối mạng.');
    }
    await page.getByRole('tab', { name: 'Mục tiêu', exact: true }).click();
    await page
      .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
      .first()
      .click();
    const goal = page.getByRole('dialog', { name: 'Một mục tiêu mới' });
    await goal.getByLabel(/Tên mục tiêu/).fill('Ôn bài khi ngoại tuyến');
    await goal
      .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Điểm danh hôm nay', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Đã học hôm nay', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/calendar');
    await page
      .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
      .click();
    await page.getByLabel('Chọn tệp .ics', { exact: true }).setInputFiles({
      name: 'TKB_ngoai_tuyen.ics',
      mimeType: 'text/calendar',
      buffer: await readFile(
        new URL('../src/lib/fixtures/uit-portal-2026.ics', import.meta.url),
      ),
    });
    await expect(
      page
        .getByRole('dialog', { name: 'Nhập lịch ICS' })
        .getByRole('status')
        .filter({ hasText: 'Đã lưu:' }),
    ).toBeVisible();
    await page.goto('/settings');
    const backupDownload = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Tải dữ liệu JSON', exact: true })
      .click();
    const backup = await readFile(
      (await (await backupDownload).path())!,
      'utf8',
    );
    expect(backup).toContain('Công việc từ phiên lạnh');
    expect(backup).toContain('Ghi chú từ phiên lạnh');
    await page
      .getByText('Hoặc dán trực tiếp nội dung mã sao lưu', { exact: true })
      .click();
    await page.getByPlaceholder('Dán nội dung JSON').fill(backup);
    await page.getByRole('button', { name: 'Khôi phục từ mã dán' }).click();
    await expect(page.getByRole('dialog')).toContainText('1 mục tiêu');
    const restore = page.getByRole('dialog');
    await restore
      .getByRole('button', {
        name: 'Xác nhận khôi phục (Ghi đè)',
        exact: true,
      })
      .click();
    await expect(restore).toBeHidden();
    await page.goto('/campus-map?room=B4.10');
    await expect(overview(page)).toHaveAttribute(
      'data-connectivity',
      'offline',
    );
    await expect(mapSwitch(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(gis(page)).toHaveCount(0);
    await page.goto('/campus-services');
    await expect(
      page.getByRole('heading', { name: 'Công tác sinh viên' }),
    ).toBeVisible();
    await expect(
      page.getByText('Mở vị trí trên Bản đồ 3D cần kết nối Internet.'),
    ).toBeVisible();
    await expect(page.locator('.campus-service-locations a')).toHaveCount(0);
    await context.close();

    context = await start();
    await context.setOffline(true);
    context.on('request', watch);
    page = context.pages()[0]!;
    await page.goto('/study');
    await expect(
      page.getByRole('button', { name: /Công việc từ phiên lạnh/ }),
    ).toBeVisible();
    await page.getByRole('tab', { name: 'Ghi chú', exact: true }).click();
    await page.getByRole('button', { name: /Ghi chú từ phiên lạnh/ }).click();
    await expect(page.locator('.study-note-text')).toHaveText(
      'Tạo trước khi nối mạng.',
    );
    await page.getByRole('tab', { name: 'Mục tiêu', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Đã học hôm nay', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(gisRequests).toEqual([]);
    const offlineGisRequests = gisRequests.length;
    await context.setOffline(false);
    await expect(mapSwitch(page)).toHaveAttribute('aria-disabled', 'false', {
      timeout: 15000,
    });
    await expect(page).toHaveURL(/\/study$/);
    await expect(gis(page)).toHaveCount(0);
    await mapSwitch(page).click();
    await expect(page.locator('.hud-toggle')).toBeVisible({ timeout: 45000 });
    const evidence = info.outputPath('cold-offline.json');
    await writeFile(
      evidence,
      JSON.stringify(
        {
          profileReopens: 2,
          offlineGisRequests,
          preference: 'map',
          academicRoutes: links,
          cache,
        },
        null,
        2,
      ),
    );
    await info.attach('cold-offline.json', {
      path: evidence,
      contentType: 'application/json',
    });
  } finally {
    await context.close();
  }
});
