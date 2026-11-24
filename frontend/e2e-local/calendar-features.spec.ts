import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import type {
  LocalEvent,
  LocalRegistrationPlan,
  LocalTimetableImport,
} from '../src/local-db/types';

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
async function seed(
  page: Page,
  data: {
    events?: LocalEvent[];
    plans?: LocalRegistrationPlan[];
    imports?: LocalTimetableImport[];
  },
) {
  await expect(page.locator('.data-loading-overlay')).toBeHidden();
  await page.evaluate(
    (payload) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1');
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(
            ['events', 'registration_plans', 'timetable_imports'],
            'readwrite',
          );
          for (const e of payload.events ?? []) tx.objectStore('events').put(e);
          for (const p of payload.plans ?? [])
            tx.objectStore('registration_plans').put(p);
          for (const s of payload.imports ?? [])
            tx.objectStore('timetable_imports').put(s);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      }),
    data,
  );
}
const fixture = (start = '073000') =>
  `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:synthetic-class\r\nDTSTART:20261116T${start}\r\nDTEND:20261116T090000\r\nSUMMARY:Buổi học synthetic\r\nRRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3\r\nEXDATE:20261130T${start}\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:synthetic-exam\r\nDTSTART:20261117T190000\r\nDTEND:20261117T200000\r\nSUMMARY:Thi synthetic\r\nEND:VEVENT\r\nEND:VCALENDAR`;
test('ICS preview, classification, import, reload, idempotency and revised file preserve both calendars', async ({
  page,
}, info) => {
  await page.goto('/calendar?date=2026-11-16');
  const mobile = info.project.name === 'mobile';
  const schedule = page.getByRole('region', { name: 'Lịch học theo ngày' });
  await expect(
    page.getByRole('tab', { name: 'Thời khóa biểu', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(
    mobile ? schedule : page.locator('.personal-period-table'),
  ).toBeVisible();
  async function openFile(text: string) {
    await page
      .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
      .click();
    const file = page.getByLabel('Chọn tệp .ics', { exact: true });
    await expect(file).toBeEnabled();
    await file.setInputFiles({
      name: 'synthetic.ics',
      mimeType: 'text/calendar',
      buffer: Buffer.from(text),
    });
    await expect(
      page
        .getByRole('dialog')
        .getByText('Xem trước và phân loại', { exact: false }),
    ).toBeVisible();
  }
  await openFile(fixture());
  expect(await records(page, 'events')).toHaveLength(0);
  await page
    .getByRole('button', { name: 'Xác nhận nhập lịch', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toContainText('thêm 2');
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(
    page.getByRole('button', { name: /Buổi học synthetic/ }).first(),
  ).toBeVisible();
  await page.reload();
  await openFile(fixture());
  await expect(
    page.getByRole('dialog').getByText('Đã tồn tại', { exact: true }),
  ).toHaveCount(2);
  await page
    .getByRole('button', { name: 'Xác nhận nhập lịch', exact: true })
    .click();
  expect(await records(page, 'events')).toHaveLength(2);
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await openFile(fixture('080000'));
  await expect(
    page.getByRole('dialog').getByText('Có thay đổi', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Xác nhận nhập lịch', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toContainText('cập nhật 1');
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  if (mobile) await expect(schedule).toContainText('08:00');
  else
    await expect(
      page.getByRole('heading', {
        name: 'Buổi học ngoài khung tiết',
        exact: true,
      }),
    ).toBeVisible();
  await page.getByRole('tab', { name: 'Lịch hoạt động', exact: true }).click();
  await expect(
    mobile
      ? page.getByRole('region', { name: 'Hoạt động theo ngày' })
      : page.locator('.activity-calendar'),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/calendar-activity-${test.info().project.name}.png`,
    fullPage: true,
  });
  await page.goto('/calendar?view=activity&date=2026-11-17');
  await expect(
    page.getByRole('button', { name: /Thi synthetic/ }).first(),
  ).toBeVisible();
});
test('exam conflict, deadline completion, Dashboard details and reload are durable in dark mode', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/calendar?view=activity&date=2026-11-18');
  await seed(page, {
    events: [
      {
        id: 'teaching',
        title: 'Lớp synthetic',
        category: 'class',
        date: '2026-11-18',
        start: '19:00',
        end: '20:30',
        location: 'A',
      },
    ],
  });
  await page.reload();
  const dialog = page.getByRole('dialog');
  await page
    .locator('.page-heading')
    .getByRole('button', { name: 'Thêm hoạt động', exact: true })
    .click();
  await dialog.getByLabel('Loại hoạt động').selectOption('exam');
  await dialog
    .getByLabel('Tiêu đề', { exact: true })
    .fill('Thi cá nhân synthetic');
  await dialog.getByLabel('Giờ bắt đầu', { exact: true }).fill('19:30');
  await dialog.getByLabel('Giờ kết thúc', { exact: true }).fill('21:00');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('Lớp synthetic');
  await dialog
    .getByRole('checkbox', { name: 'Tôi vẫn muốn lưu cả hai sự kiện' })
    .check();
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page
    .locator('.page-heading')
    .getByRole('button', { name: 'Thêm hoạt động', exact: true })
    .click();
  await dialog.getByLabel('Loại hoạt động').selectOption('deadline');
  await dialog.getByLabel('Tiêu đề', { exact: true }).fill('Nộp bài synthetic');
  await dialog.getByLabel('Giờ đến hạn', { exact: true }).fill('23:59');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page
    .getByRole('button', { name: /Nộp bài synthetic/ })
    .first()
    .click();
  await expect(dialog.getByLabel('Giờ đến hạn')).toHaveValue('23:59');
  await dialog
    .getByRole('checkbox', { name: 'Đã hoàn thành', exact: true })
    .check();
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  expect(
    (await records(page, 'events')).find((e) => e.title === 'Nộp bài synthetic')
      ?.completedAt,
  ).toBeTruthy();
  await page.screenshot({
    path: `test-results/calendar-dark-${test.info().project.name}.png`,
    fullPage: true,
  });
  await page
    .getByRole('button', { name: /Thi cá nhân synthetic/ })
    .first()
    .click();
  await dialog
    .getByLabel('Tiêu đề', { exact: true })
    .fill('Thi đã chỉnh sửa synthetic');
  await dialog.getByLabel('Ngày bắt đầu', { exact: true }).fill('2030-11-18');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.goto('/dashboard');
  await expect(
    page.getByRole('heading', { name: 'Sắp đến hạn', exact: true }),
  ).toBeVisible();
  expect(await records(page, 'events')).toHaveLength(3);
  await page
    .locator('.upcoming-section')
    .getByRole('link')
    .filter({ hasText: 'Thi đã chỉnh sửa synthetic' })
    .click();
  await expect(dialog.getByLabel('Tiêu đề', { exact: true })).toHaveValue(
    'Thi đã chỉnh sửa synthetic',
  );
  await dialog
    .getByRole('button', { name: 'Xóa sự kiện', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Xác nhận xóa', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  expect((await records(page, 'events')).map((e) => e.title).sort()).toEqual([
    'Lớp synthetic',
    'Nộp bài synthetic',
  ]);
});
test('saved comparison reads snapshots, changes preference and leaves saved plans and draft unchanged', async ({
  page,
}) => {
  await page.goto('/registration-plans');
  const sections = ['SYN001.R11', 'SYN002.R11', 'SYN003.R11'].map(
    (code, index) => ({
      code,
      courseCode: code.split('.')[0]!,
      name: 'Môn synthetic ' + index,
      format: 'LT',
      theoryCode: '',
      lecturer: '',
      credits: '3',
      semester: '1',
      academicYear: '2026',
      startDate: '2026-11-16',
      endDate: '2026-11-29',
      weekInterval: 1,
      scheduleStatus: 'fixed' as const,
      meetings: [
        {
          weekday: index === 2 ? 2 : 1,
          start: index > 0 ? '13:00' : '09:00',
          end: index > 0 ? '13:45' : '09:45',
          location: '',
          periods: [index === 1 ? 6 : 3],
        },
      ],
      issues: [],
    }),
  );
  const imports = [
    {
      id: 'catalog',
      fileName: 'synthetic.xlsx',
      importedAt: '2026-11-18T00:00:00Z',
      sections,
    },
  ];
  const plans = ['A', 'B'].map((id, index) => ({
    id,
    title: 'Phương án ' + id,
    importId: 'catalog',
    selectedCodes: [sections[0]!.code, sections[index ? 2 : 1]!.code],
    createdAt: '2026-11-18T00:00:00Z',
    updatedAt: '2026-11-18T00:00:00Z',
  }));
  await seed(page, { plans, imports });
  await page.reload();
  const before = await records(page, 'registration_plans');
  const draft = await page.getByLabel('Tên kế hoạch').inputValue();
  await page
    .getByRole('button', { name: 'So sánh phương án', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  const comparisonTable = dialog.getByRole('table', {
    name: 'So sánh sáu chỉ số',
  });
  await expect(comparisonTable.locator('tbody tr')).toHaveCount(6);
  await expect(
    dialog
      .getByRole('combobox', { name: 'Ưu tiên', exact: true })
      .locator('option'),
  ).toHaveText([
    'Số ngày đến trường ít hơn',
    'Học trễ hơn (tránh bắt đầu lúc 07:30)',
    'Cân bằng',
  ]);
  const finalBefore = (await comparisonTable.locator('tfoot').textContent())!;
  await dialog
    .getByRole('combobox', { name: 'Ưu tiên', exact: true })
    .selectOption('days');
  await expect(dialog.getByRole('status')).toContainText('A phù hợp hơn');
  await dialog
    .getByRole('combobox', { name: 'Ưu tiên', exact: true })
    .selectOption('later');
  await expect(dialog.getByRole('status')).toContainText('B phù hợp hơn');
  await expect(comparisonTable.locator('tfoot')).toHaveText(finalBefore);
  await dialog
    .getByRole('combobox', { name: 'Ưu tiên', exact: true })
    .selectOption('balanced');
  await expect(dialog.getByRole('status')).toContainText('A phù hợp hơn');
  await expect(comparisonTable.locator('tfoot')).toHaveText(finalBefore);
  await expect(comparisonTable.locator('.comparison-better')).not.toHaveCount(
    0,
  );
  await expect(comparisonTable.locator('.comparison-worse')).not.toHaveCount(0);
  await expect(
    dialog.locator('.comparison-timetables .semester-table'),
  ).toHaveCount(2);
  await expect
    .poll(() =>
      dialog
        .locator('.comparison-panel > table')
        .evaluate(
          (table) =>
            table.getBoundingClientRect().right <=
            table.closest('[role="dialog"]')!.getBoundingClientRect().right - 4,
        ),
    )
    .toBe(true);
  await expect
    .poll(() =>
      dialog
        .locator('.comparison-panel > table')
        .evaluate((table) =>
          [...table.querySelectorAll('th,td')].every(
            (cell) => cell.scrollWidth <= cell.clientWidth + 1,
          ),
        ),
    )
    .toBe(true);
  await page.screenshot({
    path: `test-results/comparison-${test.info().project.name}.png`,
    fullPage: true,
  });
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  expect(await records(page, 'registration_plans')).toEqual(before);
  await expect(page.getByLabel('Tên kế hoạch')).toHaveValue(draft);
});
test('PWA warm cache opens local calendar offline and persists a new activity after offline reload', async ({
  page,
  context,
}) => {
  await page.goto('/calendar?view=activity&date=2026-11-18');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => resolve(),
          { once: true },
        ),
      );
  });
  const manifest = await page.request.get('/manifest.webmanifest');
  expect((await manifest.json()).display).toBe('standalone');
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole('tab', { name: 'Lịch hoạt động', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByText('Ngoại tuyến', { exact: true }),
  ).toBeVisible();
  await page
    .locator('.page-heading')
    .getByRole('button', { name: 'Thêm hoạt động', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tiêu đề', { exact: true })
    .fill('Hoạt động ngoại tuyến synthetic');
  await dialog
    .getByRole('button', { name: 'Lưu sự kiện', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(
    page
      .getByRole('button', { name: /Hoạt động ngoại tuyến synthetic/ })
      .first(),
  ).toBeVisible();
  expect(await records(page, 'events')).toHaveLength(1);
  await page.goto('/calendar?date=2026-11-16');
  await page
    .getByRole('button', { name: 'Nhập lịch ICS', exact: true })
    .click();
  const file = page.getByLabel('Chọn tệp .ics', { exact: true });
  await expect(file).toBeEnabled();
  await file.setInputFiles({
    name: 'offline.ics',
    mimeType: 'text/calendar',
    buffer: Buffer.from(fixture()),
  });
  await expect(
    page
      .getByRole('dialog')
      .getByText('Xem trước và phân loại', { exact: false }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Xác nhận nhập lịch', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('status').filter({ hasText: 'Đã lưu:' }),
  ).toContainText('thêm 2');
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  expect(await records(page, 'events')).toHaveLength(3);
  await page.goto('/academic');
  await expect(
    page.getByRole('heading', { name: 'Kế hoạch học tập', exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
});

test('activity week uses clock times, month expands overflow and mobile keeps a readable agenda', async ({
  page,
}, info) => {
  await page.goto('/calendar?view=activity&date=2026-11-18');
  await seed(page, {
    events: Array.from({ length: 7 }, (_, index) => ({
      id: `activity-${index}`,
      title: `Hoạt động synthetic ${index}`,
      category: 'personal' as const,
      kind:
        index === 6
          ? ('deadline' as const)
          : index === 5
            ? ('exam' as const)
            : ('personal' as const),
      date: '2026-11-18',
      start: `${18 + Math.floor(index / 2)}:${index % 2 ? '30' : '00'}`,
      end: `${19 + Math.floor(index / 2)}:${index % 2 ? '30' : '00'}`,
      location: '',
    })),
  });
  await page.reload();
  await page.getByRole('button', { name: 'Tuần', exact: true }).click();
  if (info.project.name === 'desktop') {
    await expect(page.locator('.activity-clock-scroll')).toBeVisible();
    await expect(page.locator('.activity-clock-event')).toHaveCount(6);
    await expect(
      page
        .locator('.activity-week-markers')
        .getByText('Hoạt động synthetic 6', { exact: false }),
    ).toBeVisible();
  } else
    await expect(page.locator('.activity-mobile .activity-entry')).toHaveCount(
      7,
    );
  await page.screenshot({
    path: `test-results/activity-week-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Tháng', exact: true }).click();
  if (info.project.name === 'desktop') {
    await page
      .getByRole('button', { name: '+4 hoạt động', exact: true })
      .click();
    await expect(
      page.locator('.activity-desktop .activity-agenda .activity-entry'),
    ).toHaveCount(7);
  } else
    await expect(page.locator('.activity-mobile .activity-entry')).toHaveCount(
      7,
    );
});

test('PWA waits for explicit update, blocks dirty grades and other tabs, then reloads safely', async ({
  page,
  context,
}) => {
  const swPath = new URL('../public/sw.js', import.meta.url);
  const original = await readFile(swPath, 'utf8');
  try {
    await page.goto('/academic');
    await expect(page.locator('.data-loading-overlay')).toBeHidden();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.getByLabel('ĐTBCTL mục tiêu', { exact: true }).fill('8');
    const before = await records(page, 'academic_plans');
    await writeFile(
      swPath,
      original + '\n// e2e worker update; app artifacts and build identity stay unchanged.\n',
    );
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration!.update();
    });
    const notice = page.locator('.pwa-notice');
    await expect(notice).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByLabel('ĐTBCTL mục tiêu', { exact: true }),
    ).toHaveValue('8');
    await notice.getByRole('button', { name: 'Cập nhật', exact: true }).click();
    await expect(notice.getByRole('alert')).toContainText('đang chỉnh sửa');
    expect(await records(page, 'academic_plans')).toEqual(before);
    await page
      .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
      .click();
    await expect
      .poll(async () => (await records(page, 'academic_plans'))[0]?.target)
      .toBe(8);
    const second = await context.newPage();
    await second.goto('/settings');
    await expect(second.locator('.data-loading-overlay')).toBeHidden();
    await notice.getByRole('button', { name: 'Cập nhật', exact: true }).click();
    await expect(notice.getByRole('alert')).toContainText('đóng các tab');
    await second.close();
    await notice.getByRole('button', { name: 'Cập nhật', exact: true }).click();
    await expect(notice).toBeHidden({ timeout: 15000 });
    await expect(
      page.getByLabel('ĐTBCTL mục tiêu', { exact: true }),
    ).toHaveValue('8');
    expect((await records(page, 'academic_plans'))[0]?.target).toBe(8);
  } finally {
    await writeFile(swPath, original);
  }
});

test('a failed PWA update leaves the current offline shell and IndexedDB usable', async ({ page, context }) => {
  const swPath = new URL('../public/sw.js', import.meta.url);
  const original = await readFile(swPath, 'utf8');
  const match = original.match(/const VERSION = '([^']+)'/);
  expect(match).not.toBeNull();
  const failed = original.replace(match![1]!, match![1]! + '-failed-e2e')
    .replace('const PRECACHE = [', 'const PRECACHE = ["/missing-phase4-e2e.js",');
  expect(failed).not.toBe(original);

  try {
    await page.goto('/settings');
    await expect(page.getByText(/Sẵn sàng sử dụng ngoại tuyến/)).toBeVisible({ timeout: 60000 });
    const originalController = await page.evaluateHandle(() => navigator.serviceWorker.controller);
    const before = await records(page, 'academic_plans');
    await writeFile(swPath, failed);
    const state = await page.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      const changed = new Promise<string>((resolve) => {
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'redundant') resolve(installing.state);
          });
        }, { once: true });
      });
      await registration.update();
      return Promise.race([changed, new Promise<string>((resolve) => setTimeout(() => resolve('timeout'), 15000))]);
    });
    expect(state).toBe('redundant');
    expect(await page.evaluate((originalWorker) => navigator.serviceWorker.controller === originalWorker, originalController)).toBe(true);
    expect(await page.evaluate(async () => (await caches.keys()).some((key) => key.endsWith('-failed-e2e')))).toBe(false);
    await context.setOffline(true);
    await page.goto('/academic');
    await expect(page.getByLabel('ĐTBCTL mục tiêu', { exact: true })).toBeVisible();
    expect(await records(page, 'academic_plans')).toEqual(before);
  } finally {
    await writeFile(swPath, original);
  }
});
