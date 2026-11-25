import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { selectCalendarDate } from '../e2e-api/calendar-picker';

async function records(page: Page, store: string) {
  return page.evaluate(
    (name) =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction(name),
            request = tx.objectStore(name).getAll();
          tx.oncomplete = () => {
            resolve(request.result);
            db.close();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    store,
  );
}
test.beforeEach(async ({ page, baseURL }) => {
  const requests: string[] = [],
    errors: string[] = [];
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname.startsWith('/api/') ||
      (url.protocol.startsWith('http') &&
        url.origin !== new URL(baseURL ?? 'http://127.0.0.1:3410').origin)
    ) {
      requests.push(url.origin + url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  page.on('pageerror', (error) => errors.push(error.message));
  (page as Page & { audit: { requests: string[]; errors: string[] } }).audit = {
    requests,
    errors,
  };
});
test.afterEach(async ({ page }) => {
  const { requests, errors } = (
    page as Page & { audit: { requests: string[]; errors: string[] } }
  ).audit;
  expect(requests, 'No personal-data or external runtime requests').toEqual([]);
  expect(errors, 'No uncaught browser errors').toEqual([]);
});

test('Excel → durable plan → reload → LT/TH confirmation → timetable → keep events', async ({
  page,
}) => {
  const dialog = page.getByRole('dialog');
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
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
  await expect(dialog).toBeHidden();
  await page.getByLabel('Tìm môn hoặc lớp').fill('PAIR001');
  for (const code of ['PAIR001.R11', 'PAIR001.R11.1'])
    await page
      .getByRole('checkbox', { name: `Chọn lớp ${code}`, exact: true })
      .check();
  await page.getByLabel('Tên kế hoạch').fill('Local persistence fixture');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(
    page.getByText('Đã lưu phương án', { exact: true }),
  ).toBeVisible();
  const saved = (await records(page, 'registration_plans'))[0]!;
  expect(saved.selectedCodes).toEqual(['PAIR001.R11', 'PAIR001.R11.1']);
  expect(saved.sections).toHaveLength(2);
  expect((await records(page, 'timetable_imports'))[0]!.sections).toHaveLength(
    11,
  );
  await page.reload();
  await expect(page.getByLabel('Tên kế hoạch')).toHaveValue(
    'Local persistence fixture',
  );
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(dialog.getByRole('status')).toContainText('0/1 nhóm lớp');
  for (const checkbox of await dialog.getByRole('checkbox').all())
    if (await checkbox.isEnabled()) await checkbox.check();
  await expect(dialog.getByRole('status')).toContainText('1/1 nhóm lớp');
  await dialog
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('region', { name: 'Quản lý xác nhận' }),
  ).toContainText('1 nhóm đang tự xác nhận');
  const confirmed = await records(page, 'events');
  expect(confirmed).toHaveLength(10);
  expect(
    confirmed.every(
      (e) => (e.importedClass as { periods: number[] }).periods.length > 0,
    ),
  ).toBeTruthy();
  await page.goto('/calendar');
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  await selectCalendarDate(page, '2026-10-07');
  await expect(
    page.locator(
      '.personal-period-table .semester-block[data-section="PAIR001.R11.1"]',
    ),
  ).toBeVisible();
  await page.goto('/registration-plans');
  await page
    .getByRole('button', {
      name: 'Hủy xác nhận nhóm lớp PAIR001.R11',
      exact: true,
    })
    .click();
  await dialog
    .getByRole('radio', {
      name: 'Giữ các buổi học trong Lịch của tôi',
      exact: true,
    })
    .check();
  await dialog
    .getByRole('button', { name: 'Xác nhận hủy', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  expect(
    (await records(page, 'registration_plans'))[0]!.registeredCodes,
  ).toEqual([]);
  expect(await records(page, 'events')).toHaveLength(10);
});

test('storage quota failure is visible and never reports a saved empty plan', async ({
  page,
}) => {
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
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
  await page.getByLabel('Tìm môn hoặc lớp').fill('ONLY001');
  await page
    .getByRole('checkbox', { name: 'Chọn lớp ONLY001.R11', exact: true })
    .check();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'registration_plans')
        throw new DOMException(
          'Injected storage quota failure',
          'QuotaExceededError',
        );
      return put.apply(this, args);
    };
  });
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-error[role="alert"]')).toContainText(
    'Injected storage quota failure',
  );
  expect(await records(page, 'registration_plans')).toHaveLength(0);
  await expect(
    page.getByText('Đã lưu phương án', { exact: true }),
  ).toBeHidden();
});

test('goals are durable; backups preview before restore; theme round-trips', async ({
  page,
}) => {
  await page.goto('/goals');
  await page
    .getByRole('button', { name: /Tạo mục tiêu|Mục tiêu mới|Thêm mục tiêu/ })
    .first()
    .click();
  await page.getByLabel('Tên mục tiêu').fill('Synthetic local goal');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.reload();
  await expect(
    page.getByText('Synthetic local goal', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Điểm danh hôm nay', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Ghi chú Synthetic local goal', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByLabel('Ghi chú', { exact: true })
    .fill('Synthetic retained journal');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '8', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Lưu ghi chú', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page
    .getByRole('button', { name: 'Đã học hôm nay', exact: true })
    .click();
  await page.reload();
  await expect
    .poll(async () => (await records(page, 'goals'))[0]?.entries)
    .toEqual([
      expect.objectContaining({
        checkedIn: false,
        note: 'Synthetic retained journal',
        rating: 8,
      }),
    ]);
  expect(await records(page, 'goals')).toHaveLength(1);
  await page.goto('/settings');
  await page.getByLabel('Chế độ hiển thị').selectOption('dark');
  await expect
    .poll(async () => (await records(page, 'preferences'))[0]?.appearance)
    .toBe('dark');
  const download = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Tải dữ liệu JSON', exact: true })
    .click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const backup = Buffer.concat(chunks).toString('utf8');
  expect(JSON.parse(backup).data.goals).toHaveLength(1);
  await page
    .getByText('Hoặc dán trực tiếp nội dung mã sao lưu', { exact: true })
    .click();
  await page.getByPlaceholder('Dán nội dung JSON').fill(backup);
  await page
    .getByRole('button', { name: 'Khôi phục từ mã dán', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText('1 mục tiêu');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Hủy', exact: true })
    .click();
  expect(await records(page, 'goals')).toHaveLength(1);
  await page.getByLabel('Chế độ hiển thị').selectOption('light');
  await page
    .getByRole('button', { name: 'Khôi phục từ mã dán', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận khôi phục (Ghi đè)', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByLabel('Chế độ hiển thị')).toHaveValue('dark');
  await page
    .getByPlaceholder('Dán nội dung JSON')
    .fill('{"schemaVersion":999}');
  await page
    .getByRole('button', { name: 'Khôi phục từ mã dán', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await records(page, 'goals')).toHaveLength(1);
});

test('all academic routes load without authentication or API requests', async ({
  page,
}) => {
  for (const path of [
    '/dashboard',
    '/academic',
    '/courses',
    '/study-resources',
    '/calendar',
    '/settings',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(
      page.getByText('Không mở được dữ liệu cục bộ.', { exact: true }),
    ).toBeHidden();
    expect(new URL(page.url()).pathname).toBe(path);
  }
  await page.goto('/courses');
  await page
    .getByPlaceholder('Tìm theo mã môn hoặc tên môn học...')
    .fill('IT001');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(page.locator('main')).toContainText('IT001');
});

test('manual academic grades, term count and target survive save and reload', async ({
  page,
}) => {
  await page.goto('/academic');
  await page
    .getByRole('button', { name: 'Thêm môn học', exact: true })
    .first()
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Nhập môn thủ công', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Mã môn (nếu có)', { exact: true })
    .fill('SYNTHETIC-PERSONAL');
  await dialog
    .getByLabel('Tên môn', { exact: true })
    .fill('Synthetic personal grade fixture');
  await dialog.getByLabel('Tổng tín chỉ', { exact: true }).fill('3');
  await dialog
    .getByRole('combobox', { name: 'Loại điểm', exact: true })
    .selectOption('actual');
  await dialog
    .getByRole('spinbutton', { name: 'Điểm cuối môn (0–10)', exact: true })
    .fill('8.5');
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.getByLabel('ĐTBCTL mục tiêu', { exact: true }).fill('8');
  await page.getByRole('button', { name: 'Thêm năm học', exact: true }).click();
  await page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }).click();
  await expect
    .poll(async () => (await records(page, 'academic_plans'))[0]?.target)
    .toBe(8);
  const before = (await records(page, 'academic_plans'))[0]!;
  expect(before.attempts).toEqual([
    expect.objectContaining({
      actual: 8.5,
      credits: 3,
      courseCode: 'SYNTHETIC-PERSONAL',
    }),
  ]);
  await page.reload();
  await expect(page.getByLabel('ĐTBCTL mục tiêu', { exact: true })).toHaveValue(
    '8',
  );
  expect((await records(page, 'academic_plans'))[0]).toEqual(before);
  await expect(
    page.getByRole('button', { name: /Đối chiếu điểm cũ/ }),
  ).toBeHidden();
});

test('weekly teaching events persist across year boundaries and update the dashboard', async ({
  page,
}) => {
  await page.goto('/calendar');
  await selectCalendarDate(page, '2026-12-30');
  await page
    .locator('.page-heading')
    .getByRole('button', { name: 'Thêm buổi học', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tên sự kiện')
    .fill('Synthetic weekly personal activity');
  for (const checkbox of await dialog.getByRole('checkbox').all())
    await checkbox.uncheck();
  await dialog.getByRole('checkbox', { name: /T2/ }).check();
  await dialog.getByRole('checkbox', { name: /T4/ }).check();
  await dialog
    .getByRole('combobox', { name: 'Từ tiết', exact: true })
    .selectOption('2');
  await dialog
    .getByRole('combobox', { name: 'Đến tiết', exact: true })
    .selectOption('4');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  const events = await records(page, 'events');
  expect(events.map((e) => e.date).sort()).toEqual([
    '2026-12-28',
    '2026-12-30',
  ]);
  expect(
    events.every((e) => e.start === '08:20' && e.end === '10:50'),
  ).toBeTruthy();
  await page.reload();
  await selectCalendarDate(page, '2026-12-30');
  await expect(
    page.getByText('Synthetic weekly personal activity').first(),
  ).toBeVisible();
  expect(await records(page, 'events')).toEqual(events);
});

test('manual catalog needs no program; cross-tab goals synchronize; resource links stay external', async ({
  page,
  context,
}) => {
  await page.goto('/academic');
  await expect(
    page.getByRole('button', { name: 'Hướng dẫn sử dụng', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Thêm môn học', exact: true })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('searchbox').fill('IS216');
  await expect(
    page.getByRole('dialog').getByRole('checkbox', { name: /IS216/ }),
  ).toBeVisible();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Đóng', exact: true })
    .click();
  const second = await context.newPage();
  const requests: string[] = [];
  await second.route('**/api/**', (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  try {
    await second.goto('/goals');
    await page.goto('/goals');
    await page
      .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
      .first()
      .click();
    await page.getByLabel('Tên mục tiêu').fill('Synthetic cross-tab goal');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
      .click();
    await expect(
      second.getByText('Synthetic cross-tab goal', { exact: true }),
    ).toBeVisible();
    expect(requests).toEqual([]);
  } finally {
    await second.close();
  }
  await page.goto('/study-resources');
  const resources = page.locator('main a[target="_blank"]');
  await expect(resources).toHaveCount(5);
  for (const link of await resources.all())
    await expect(link).toHaveAttribute('rel', /noopener/);
});

test('saved registration survives closing and reopening an isolated browser profile', async ({
  playwright,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop',
    'One persistent Chromium profile is sufficient for the restart boundary.',
  );
  const directory = testInfo.outputPath('isolated-profile');
  const attempts: string[] = [];
  async function launch() {
    const context = await playwright.chromium.launchPersistentContext(
      directory,
      { headless: true },
    );
    await context.route('**/api/**', (route) => {
      attempts.push(route.request().url());
      return route.abort();
    });
    return context;
  }
  let context = await launch();
  try {
    const page = context.pages()[0]!;
    await page.goto(
      `${testInfo.project.use.baseURL ?? 'http://127.0.0.1:3410'}/registration-plans`,
    );
    // This manually launched persistent profile does not inherit the ordinary
    // post-announcement fixture. Complete the actual first-visit flow explicitly.
    const announcement = page.getByRole('dialog', { name: 'MyUIT có gì mới?' });
    await expect(announcement).toBeVisible();
    await announcement.getByLabel('Không hiển thị lại thông báo này').check();
    await announcement
      .getByRole('button', { name: 'Đã hiểu', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Nhập tệp UIT', exact: true })
      .click();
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
    await page.getByLabel('Tìm môn hoặc lớp').fill('ONLY001');
    await page
      .getByRole('checkbox', { name: 'Chọn lớp ONLY001.R11', exact: true })
      .check();
    await page.getByLabel('Tên kế hoạch').fill('Browser restart fixture');
    await page
      .getByRole('button', { name: 'Lưu phương án', exact: true })
      .click();
    await expect(
      page.getByText('Đã lưu phương án', { exact: true }),
    ).toBeVisible();
    const before = await records(page, 'registration_plans');
    await context.close();
    context = await launch();
    const reopened = context.pages()[0]!;
    await reopened.goto(
      `${testInfo.project.use.baseURL ?? 'http://127.0.0.1:3410'}/registration-plans`,
    );
    await expect(reopened.getByLabel('Tên kế hoạch')).toHaveValue(
      'Browser restart fixture',
    );
    expect(await records(reopened, 'registration_plans')).toEqual(before);
    await reopened
      .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
      .click();
    await expect(
      reopened.getByRole('dialog').getByRole('status'),
    ).toContainText('0/1 nhóm lớp');
    expect(attempts).toEqual([]);
  } finally {
    await context.close();
  }
});

test('inconsistent stored references remain exportable and can be recovered without a reset', async ({
  page,
}) => {
  async function downloadText(button: string) {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: button, exact: true }).click();
    const stream = await (await download).createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks).toString('utf8');
  }
  await page.goto('/settings');
  const validBackup = await downloadText('Tải dữ liệu JSON');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1');
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction('registration_plans', 'readwrite');
          tx.objectStore('registration_plans').put({
            id: 'synthetic-corrupt-plan',
            importId: 'missing-fixture-import',
            source: 'imported',
            name: 'Synthetic corruption fixture',
            selectedCodes: ['SYN-MISSING'],
            sections: [],
            updatedAt: new Date().toISOString(),
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Khôi phục bộ nhớ' }),
  ).toBeVisible();
  const raw = JSON.parse(await downloadText('Xuất dữ liệu để khôi phục'));
  expect(raw.data.registrationPlans[0].id).toBe('synthetic-corrupt-plan');
  expect(await records(page, 'registration_plans')).toHaveLength(1);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByLabel('Chọn bản sao lưu để khôi phục').setInputFiles({
    name: 'synthetic-valid-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(validBackup),
  });
  await expect(
    page.getByRole('region', { name: 'Khôi phục bộ nhớ' }),
  ).toBeHidden();
  await expect(
    page.getByRole('heading', { name: 'Cài đặt', exact: true }),
  ).toBeVisible();
  expect(await records(page, 'registration_plans')).toHaveLength(0);
});
