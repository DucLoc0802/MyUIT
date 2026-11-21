import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve('..');
const output = join(root, '.tools/campus-phase25/panorama-test-dist');
const gis = (page: Page) =>
  page.frameLocator('iframe[title="Bản đồ UIT iMap"]');

test.beforeAll(() => {
  const { version } = JSON.parse(
    readFileSync(join(root, 'frontend/public/gis/dataset.json'), 'utf8'),
  );
  mkdirSync(output, { recursive: true });
  const log = execFileSync(
    process.execPath,
    [
      join(root, 'integrations/campus-gis/node_modules/vite/bin/vite.js'),
      'build',
      '--outDir',
      output,
      '--emptyOutDir',
    ],
    {
      cwd: join(root, 'integrations/campus-gis'),
      env: {
        ...process.env,
        VITE_BASE_PATH: '/gis/',
        VITE_API_URL: `/gis/data/${version}`,
        VITE_TILE_BASE_URL: '/panorama-test',
        VITE_SCHEDULE_URL: '',
        VITE_SITE_URL: 'http://127.0.0.1:3411',
      },
      encoding: 'utf8',
    },
  );
  writeFileSync(join(output, 'test-build.log'), log);
});

// This browser-only fixture serves a configured Vite variant without changing
// production public assets, adding a backend, or depending on sibling folders.
async function configured(
  page: Page,
  mode: 'ok' | 'missing' | 'hanging' | 'tiles-fail' = 'ok',
) {
  await page.route(/\/gis(?:[/?]|$)/, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith('/gis/assets/')) {
      const file = join(output, path.slice('/gis/'.length));
      await route.fulfill({
        body: readFileSync(file),
        contentType: path.endsWith('.js')
          ? 'application/javascript'
          : 'text/css',
      });
    } else if (
      path === '/gis/' ||
      path === '/gis' ||
      path.startsWith('/gis/scene/')
    ) {
      await route.fulfill({
        response: await route.fetch(),
        body: readFileSync(join(output, 'index.html')),
      });
    } else await route.fallback();
  });
  await page.route('**/panorama-test/**', async (route) => {
    if (mode === 'hanging') return; // Deliberately unresolved until navigation/abort.
    if (mode === 'missing') return route.fulfill({ status: 404 });
    if (mode === 'tiles-fail' && route.request().method() !== 'HEAD')
      return route.abort();
    // Synthetic image fixture verifies URL/renderer behavior, not a real CDN.
    const image = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
      'base64',
    );
    await route.fulfill({
      body: route.request().method() === 'HEAD' ? Buffer.alloc(0) : image,
      contentType: 'image/png',
    });
  });
}

async function open(page: Page) {
  await page.goto('/campus-map');
  await expect(page.locator('.campus-loading')).toHaveCount(0, {
    timeout: 45000,
  });
  await gis(page)
    .locator('model-viewer')
    .evaluate(async (element) => {
      const model = element as unknown as { loaded: boolean };
      if (!model.loaded)
        await new Promise<void>((resolve) =>
          element.addEventListener('load', () => resolve(), { once: true }),
        );
    });
}

async function scene(page: Page) {
  const frame = page
    .frames()
    .find((frame) => /^\/gis(?:\/|$)/.test(new URL(frame.url()).pathname))!;
  await frame.goto(new URL('/gis/scene/0-cng-a?embedded=1', page.url()).href);
  return frame;
}

async function recover(page: Page) {
  await gis(page)
    .getByRole('button', { name: 'Quay lại bản đồ 3D', exact: true })
    .click();
  await expect(gis(page).locator('.gis-panorama')).toHaveCount(0);
  await expect(gis(page).locator('model-viewer')).toBeVisible();
  await gis(page).getByRole('button', { name: 'B', exact: true }).click();
  await gis(page).getByRole('button', { name: 'B4.10', exact: true }).click();
  await expect(gis(page).locator('.gis-room-dialog')).toContainText('B4.10');
}

test('unconfigured panorama sends no image requests and keeps map usable on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const images: string[] = [];
  page.on('request', (request) => {
    if (/preview\.jpg|\/panorama-test\//.test(request.url()))
      images.push(request.url());
  });
  await open(page);
  await scene(page);
  await expect(
    gis(page).getByText('Chế độ tham quan 360° chưa khả dụng.'),
  ).toBeVisible();
  await page.screenshot({
    path: join(root, '.tools/campus-phase25/panorama-unavailable-mobile.png'),
  });
  await recover(page);
  expect(images).toEqual([]);
});

for (const metadata of [[], { invalid: true }, [{ id: 'bad', levels: null }]]) {
  test(`invalid scene metadata recovers: ${JSON.stringify(metadata)}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await configured(page);
    await page.route('**/gis/data/**/tourScenes.json', (route) =>
      route.fulfill({ json: metadata }),
    );
    await open(page);
    await scene(page);
    await expect(
      gis(page).getByText('Chưa tải được thông tin cảnh tham quan 360°.'),
    ).toBeVisible();
    await recover(page);
    expect(errors).toEqual([]);
  });
}

for (const mode of ['missing', 'hanging', 'tiles-fail'] as const) {
  test(`${mode} preview has bounded recovery`, async ({ page }) => {
    await configured(page, mode);
    await open(page);
    await scene(page);
    await expect(gis(page).getByRole('alert')).toBeVisible({ timeout: 18000 });
    await recover(page);
  });
}

test('configured static base renders, navigates scenes and handles WebGL context loss', async ({
  page,
}) => {
  const errors: string[] = [],
    requests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/panorama-test/')) requests.push(request.url());
  });
  await configured(page);
  await open(page);
  const frame = await scene(page);
  await expect(
    gis(page).getByRole('button', { name: 'Cảnh tiếp theo', exact: true }),
  ).toBeVisible({ timeout: 18000 });
  await gis(page)
    .getByRole('button', { name: 'Cảnh tiếp theo', exact: true })
    .click();
  await expect.poll(() => frame.url()).toContain('/scene/1-sn-c');
  await expect(
    gis(page).getByRole('button', { name: 'Thoát panorama', exact: true }),
  ).toBeVisible();
  expect(requests.some((url) => /\/0-cng-a\/preview\.jpg$/.test(url))).toBe(
    true,
  );
  expect(
    requests.some((url) =>
      /\/0-cng-a\/\d+\/[fblrud]\/\d+\/\d+\.jpg$/.test(url),
    ),
  ).toBe(true);
  await gis(page)
    .locator('.gis-panorama canvas')
    .evaluate((canvas) =>
      canvas.dispatchEvent(
        new Event('webglcontextlost', { bubbles: true, cancelable: true }),
      ),
    );
  await expect(gis(page).getByRole('alert')).toContainText('Thiết bị');
  await recover(page);
  expect(errors).toEqual([]);
});

test('leaving during a pending request does not crash GIS', async ({
  page,
}) => {
  await configured(page, 'hanging');
  await open(page);
  await scene(page);
  await expect(
    gis(page).locator('.gis-panorama-error[role="status"]'),
  ).toContainText('Đang tải');
  await recover(page);
});

test('missing scene metadata has an exit without blocking core map', async ({
  page,
}) => {
  await configured(page);
  await page.route('**/gis/data/**/tourScenes.json', (route) =>
    route.fulfill({ status: 404 }),
  );
  await open(page);
  await scene(page);
  await expect(gis(page).getByRole('alert')).toContainText(
    'Chưa tải được thông tin',
  );
  await recover(page);
});

test('Marzipano WebGL initialization failure is caught', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await configured(page);
  await open(page);
  const frame = page
    .frames()
    .find((frame) => /^\/gis(?:\/|$)/.test(new URL(frame.url()).pathname))!;
  await frame.evaluate(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      context: string,
      ...args: unknown[]
    ) {
      if (context === 'webgl' || context === 'experimental-webgl') return null;
      return Reflect.apply(original, this, [context, ...args]);
    } as typeof original;
  });
  await gis(page)
    .getByRole('button', { name: 'Bật/Tắt chế độ xem 360' })
    .click();
  await gis(page)
    .getByRole('button', { name: 'Mở ảnh 360° tại Cổng A', exact: true })
    .click();
  await expect(gis(page).getByRole('alert')).toContainText('Chưa tải được ảnh');
  await recover(page);
  expect(errors).toEqual([]);
});

test('unknown scene ID remains recoverable', async ({ page }) => {
  await configured(page);
  await open(page);
  const frame = page
    .frames()
    .find((frame) => /^\/gis(?:\/|$)/.test(new URL(frame.url()).pathname))!;
  await frame.goto(
    new URL('/gis/scene/unknown-scene?embedded=1', page.url()).href,
  );
  await expect(gis(page).getByRole('alert')).toContainText(
    'Không tìm thấy cảnh',
  );
  await recover(page);
});
