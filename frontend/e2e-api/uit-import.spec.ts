import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const fixture = fileURLToPath(
  new URL(
    '../../contracts/fixtures/section-groups.sample.xlsx',
    import.meta.url,
  ),
);
async function open(page: Page) {
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử nhập Excel');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`worker-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
}
test('auto worker preview works without import APIs, preserves data on failed save and persists on retry', async ({
  page,
}) => {
  const errors: string[] = [],
    requests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page);
  let unavailable = true;
  await page.route('**/api/v1/timetable-imports**', async (route) => {
    requests.push(route.request().url());
    if (unavailable)
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: '{}',
      });
    else await route.continue();
  });
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tôi đã xem quy ước').check();
  await dialog.getByLabel('Tệp thời khóa biểu UIT').setInputFiles(fixture);
  await expect(dialog).toBeHidden();
  expect(requests).toEqual([]);
  await expect(
    page.getByRole('button', { name: 'Đọc tệp Excel', exact: true }),
  ).toHaveCount(0);
  await page.getByLabel('Tìm môn hoặc lớp').fill('PAIR001');
  await page
    .getByRole('checkbox', { name: 'Chọn lớp PAIR001.R11', exact: true })
    .check();
  await page
    .getByRole('checkbox', { name: 'Chọn lớp PAIR001.R11.1', exact: true })
    .check();
  await expect(page.locator('.planner-feedback')).toContainText(
    'chưa đối chiếu lịch cá nhân',
  );
  expect(requests).toEqual([]);
  await page.getByLabel('Tên kế hoạch').fill('Kế hoạch worker');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-error')).toContainText(
    'Máy chủ tạm thời chưa sẵn sàng',
  );
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 2 lớp');
  unavailable = false;
  await page.route('**/api/v1/registration-plans/imported', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  );
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-error')).toContainText(
    'Máy chủ tạm thời chưa sẵn sàng',
  );
  await expect(page.locator('.planner-feedback')).toContainText(
    'Danh mục đang ở trên thiết bị',
  );
  await expect(
    page.getByRole('checkbox', { name: 'Chọn lớp PAIR001.R11', exact: true }),
  ).toBeChecked();
  await page.unroute('**/api/v1/registration-plans/imported');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  const events = await page.evaluate(
    async () =>
      (
        await (
          await fetch('/api/v1/events?from=2026-09-07&to=2026-12-26')
        ).json()
      ).items,
  );
  expect(events).toEqual([]);
  await page.reload();
  await page.getByRole('button', { name: /Phương án đã lưu \(/ }).click();
  await dialog
    .getByRole('button', { name: 'Mở phương án Kế hoạch worker', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 2 lớp');
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
test('replacement, cancellation, invalid files and convention acknowledgement keep the dialog responsive', async ({
  page,
}) => {
  await open(page);
  const dialog = page.getByRole('dialog'),
    input = dialog.getByLabel('Tệp thời khóa biểu UIT');
  await input.setInputFiles(fixture);
  await dialog
    .getByRole('button', { name: 'Hủy đọc tệp', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('Đã hủy đọc tệp');
  await input.setInputFiles(fixture);
  await input.setInputFiles({
    name: 'invalid.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('invalid'),
  });
  await expect(dialog.getByRole('alert')).toContainText('Chỉ hỗ trợ');
  await page.waitForTimeout(500);
  await expect(dialog).toBeVisible();
  await input.setInputFiles({
    name: 'invalid.xlsx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('not excel'),
  });
  await expect(dialog.getByRole('alert')).toContainText('Không đọc được Excel');
  await input.setInputFiles(fixture);
  await expect(dialog.getByRole('status')).toContainText('Đã đọc');
  await expect(dialog).toBeVisible();
  // The acknowledgement immediately unmounts this checkbox after parsing.
  await dialog.getByLabel('Tôi đã xem quy ước').click();
  await expect(dialog).toBeHidden();
});
test('real supplied workbook has full parser parity and measurable responsive preview', async ({
  page,
}) => {
  const real = process.env.UIT_REAL_FILE;
  test.skip(!real, 'Set UIT_REAL_FILE to the owner-supplied local workbook.');
  const require = createRequire(import.meta.url);
  const {
    parseTimetable,
  } = require('../../backend/dist/test/timetable-legacy.fixture.js');
  const expected = await parseTimetable(readFileSync(real!), 45);
  await page.addInitScript(() => {
    const native = window.Worker;
    const samples: unknown[] = [];
    let selectedAt = 0;
    window.addEventListener(
      'change',
      (event) => {
        if (
          event.target instanceof HTMLInputElement &&
          event.target.type === 'file'
        )
          selectedAt = performance.now();
      },
      true,
    );
    Object.assign(window, { __uitSamples: samples, __uitTicks: 0 });
    window.Worker = class extends native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        const started = performance.now();
        let ready = started;
        this.addEventListener('message', (event) => {
          if (event.data.type === 'READY') ready = performance.now();
          if (event.data.type === 'SUCCESS')
            samples.push({
              ...event.data,
              workerStartupMs: ready - started,
              workerTotalMs: performance.now() - started,
              selectionToWorkerMs: started - selectedAt,
              selectionToParseMs: ready - selectedAt,
              selectedAt,
            });
        });
      }
    };
    setInterval(() => {
      const w = window as unknown as { __uitTicks: number };
      w.__uitTicks++;
    }, 20);
  });
  await open(page);
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tôi đã xem quy ước').check();
  const before = await page.evaluate(() => ({
    time: performance.now(),
    ticks: (window as unknown as { __uitTicks: number }).__uitTicks,
  }));
  await dialog.getByLabel('Tệp thời khóa biểu UIT').setInputFiles(real!);
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel('Tìm môn hoặc lớp')).toBeEnabled();
  const measured = await page.evaluate(() => {
    const w = window as unknown as {
      __uitSamples: {
        sections: Record<string, unknown>[];
        timings: unknown;
        workerStartupMs: number;
        workerTotalMs: number;
        selectionToWorkerMs: number;
        selectionToParseMs: number;
        selectedAt: number;
      }[];
      __uitTicks: number;
    };
    return {
      time: performance.now(),
      ticks: w.__uitTicks,
      sample: w.__uitSamples[0],
    };
  });
  expect(
    measured.sample!.sections.map(
      ({
        component,
        parentClassCode,
        practiceRequired,
        pairingIssues,
        ...section
      }) => {
        void component;
        void parentClassCode;
        void practiceRequired;
        void pairingIssues;
        return section;
      },
    ),
  ).toEqual(JSON.parse(JSON.stringify(expected)));
  expect(measured.ticks).toBeGreaterThan(before.ticks + 2);
  console.log(
    JSON.stringify({
      previewMs: measured.time - measured.sample!.selectedAt,
      automationToPreviewMs: measured.time - before.time,
      selectionToWorkerMs: measured.sample!.selectionToWorkerMs,
      selectionToParseMs: measured.sample!.selectionToParseMs,
      mainThreadTicks: measured.ticks - before.ticks,
      workerStartupMs: measured.sample!.workerStartupMs,
      workerTotalMs: measured.sample!.workerTotalMs,
      timings: measured.sample!.timings,
      sections: expected.length,
    }),
  );
});
