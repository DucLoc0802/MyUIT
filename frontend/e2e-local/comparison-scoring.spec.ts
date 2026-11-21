import { test, expect, type Page } from '@playwright/test';
import type { PlannerSection } from '../src/domain/registration-plans/registration-planner';

function section(
  code: string,
  weekday: number,
  start: string,
  end: string,
): PlannerSection {
  return {
    code,
    courseCode: code.split('.')[0]!,
    name: 'Môn synthetic ' + code,
    format: 'LT',
    theoryCode: '',
    lecturer: '',
    credits: '3',
    semester: '1',
    academicYear: '2026',
    startDate: '2026-11-16',
    endDate: '2026-11-29',
    weekInterval: 1,
    scheduleStatus: 'fixed',
    meetings: [{ weekday, start, end, location: '', periods: [3] }],
    issues: [],
  };
}
async function setup(page: Page) {
  await page.goto('/registration-plans');
  await expect(page.locator('.data-loading-overlay')).toBeHidden();
  const a1 = section('SYN001.R11', 1, '07:30', '09:00'),
    a2 = section('SYN001.R11.1', 1, '10:00', '11:00'),
    a3 = section('SYN002.R11', 1, '13:00', '13:45');
  a2.format = 'HT1';
  a2.theoryCode = a1.code;
  a3.weekInterval = 2;
  const b1 = section('SYN001.R12', 1, '09:00', '09:45'),
    b2 = section('SYN001.R12.1', 1, '10:00', '11:00'),
    b3 = section('SYN002.R12', 2, '13:00', '13:45');
  b2.format = 'HT1';
  b2.theoryCode = b1.code;
  const c1 = section('SYN003.R11', 1, '09:00', '09:45'),
    c2 = section('SYN003.R11.1', 2, '09:00', '09:45');
  c2.format = 'HT2';
  c2.theoryCode = c1.code;
  c2.scheduleStatus = 'lecturer_arranged';
  c2.meetings = [];
  const large = Array.from({ length: 8 }, (_, i) =>
    section(
      `SYN10${i}.R11`,
      (i % 7) + 1,
      i === 7 ? '15:00' : '13:00',
      i === 7 ? '15:45' : '13:45',
    ),
  );
  const sections = [a1, a2, a3, b1, b2, b3, c1, c2, ...large];
  const plans = [
    ['A', [a1.code, a2.code, a3.code]],
    ['B', [b1.code, b2.code, b3.code]],
    ['C', [c1.code, c2.code]],
    ['D', large.map((s) => s.code)],
  ] as const;
  await page.evaluate(
    ({ sections, plans }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction(
              ['registration_plans', 'timetable_imports'],
              'readwrite',
            );
          tx.objectStore('timetable_imports').put({
            id: 'scoring-source',
            fileName: 'synthetic.xlsx',
            importedAt: '2026-11-18T00:00:00Z',
            sections,
          });
          for (const [id, selectedCodes] of plans)
            tx.objectStore('registration_plans').put({
              id,
              title: 'Synthetic ' + id,
              importId: 'scoring-source',
              selectedCodes: [...selectedCodes],
              createdAt: '2026-11-18T00:00:00Z',
              updatedAt: '2026-11-18T00:00:00Z',
            });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      }),
    { sections, plans },
  );
  await page.reload();
  await expect(page.locator('.data-loading-overlay')).toBeHidden();
}
async function snapshot(page: Page) {
  return page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onsuccess = () => {
          const db = open.result,
            names = [...db.objectStoreNames],
            tx = db.transaction(names),
            requests = names.map((name) => ({
              name,
              request: tx.objectStore(name).getAll(),
            }));
          tx.oncomplete = () => {
            resolve(
              requests.map(({ name, request }) => ({
                name,
                records: request.result,
              })),
            );
            db.close();
          };
          tx.onabort = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      }),
  );
}
test('six metrics deduplicate LT/TH, follow the evaluated week and keep preference-independent scores in both themes', async ({
  page,
}, testInfo) => {
  await setup(page);
  const before = await snapshot(page),
    draft = await page.getByLabel('Tên kế hoạch').inputValue();
  await page
    .getByRole('button', { name: 'So sánh phương án', exact: true })
    .click();
  const dialog = page.getByRole('dialog'),
    table = dialog.getByRole('table', { name: 'So sánh sáu chỉ số' });
  await expect(table.locator('tbody tr')).toHaveCount(6);
  await expect(
    table.locator('tbody tr').nth(0).locator('td strong'),
  ).toHaveText(['2', '2']);
  await expect(
    table.locator('tbody tr').nth(1).locator('td strong'),
  ).toHaveText(['6', '6']);
  await expect(
    table.locator('tbody tr').nth(4).locator('td strong'),
  ).toHaveText(['3,5 /10', '3,5 /10']);
  const footer = (await table.locator('tfoot').textContent())!;
  for (const [value, winner] of [
    ['days', 'A'],
    ['later', 'B'],
    ['balanced', 'A'],
  ]) {
    await dialog
      .getByRole('combobox', { name: 'Ưu tiên', exact: true })
      .selectOption(value!);
    await expect(dialog.getByRole('status')).toContainText(
      `Phương án ${winner} phù hợp hơn`,
    );
    await expect(table.locator('tfoot')).toHaveText(footer);
  }
  await expect(dialog.getByLabel('Tuần đánh giá', { exact: true })).toHaveValue(
    '2026-11-16',
  );
  await dialog.getByRole('button', { name: 'Tuần sau để so sánh' }).click();
  await expect(
    table.locator('tbody tr').nth(3).locator('td strong'),
  ).toHaveText(['0', '0']);
  await expect(
    table.locator('tbody tr').nth(5).locator('td strong'),
  ).toHaveText(['10 /10', '10 /10']);
  await dialog.getByRole('button', { name: 'Tuần trước để so sánh' }).click();
  await expect(table.locator('tfoot')).toHaveText(footer);
  await dialog
    .getByText('Cách tính điểm và dữ liệu từng môn', { exact: true })
    .click();
  await expect(
    dialog.getByText(/LT\/TH có cùng giá trị tín chỉ chỉ tính một lần/),
  ).toBeVisible();
  await dialog
    .getByText('Cách tính điểm và dữ liệu từng môn', { exact: true })
    .click();
  for (const width of testInfo.project.name === 'desktop' ? [1440, 768] : [375])
    for (const theme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await table.scrollIntoViewIfNeeded();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        await table.evaluate((node) =>
          [...node.querySelectorAll('th,td')].every(
            (cell) => cell.scrollWidth <= cell.clientWidth + 1,
          ),
        ),
      ).toBe(true);
      await page.screenshot({
        path: testInfo.outputPath(`scoring-${width}-${theme}.png`),
      });
    }
  if (testInfo.project.name === 'mobile') {
    await dialog
      .getByRole('button', { name: 'Thời khóa biểu B', exact: true })
      .click();
    await expect(
      dialog.locator('.comparison-timetables > section').nth(1),
    ).toBeVisible();
    await expect(
      dialog.locator('.comparison-timetables > section').nth(0),
    ).toBeHidden();
  }
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  expect(await snapshot(page)).toEqual(before);
  await expect(page.getByLabel('Tên kế hoạch')).toHaveValue(draft);
});
test('missing schedules remain neutral without perfect scores and unequal workload prevents an equivalent recommendation', async ({
  page,
}) => {
  await setup(page);
  const before = await snapshot(page);
  await page
    .getByRole('button', { name: 'So sánh phương án', exact: true })
    .click();
  const dialog = page.getByRole('dialog'),
    table = dialog.getByRole('table', { name: 'So sánh sáu chỉ số' });
  await dialog
    .getByRole('combobox', { name: 'Phương án B', exact: true })
    .selectOption('C');
  for (const row of [2, 3, 5])
    await expect(
      table.locator('tbody tr').nth(row).locator('.comparison-worse'),
    ).toHaveCount(0);
  await expect(table.locator('.comparison-score-missing')).toHaveCount(2);
  await expect(
    dialog.getByRole('region', { name: 'Cảnh báo dữ liệu và tính hợp lệ' }),
  ).toContainText('không coi thời gian chưa rõ là thời gian rảnh');
  await expect(dialog.getByRole('status')).toContainText('Chưa đủ dữ liệu');
  await dialog
    .getByRole('combobox', { name: 'Phương án B', exact: true })
    .selectOption('D');
  await expect(
    dialog.getByRole('region', { name: 'Cảnh báo dữ liệu và tính hợp lệ' }),
  ).toContainText('tải học tương đương');
  await expect(dialog.getByRole('status')).toContainText('tải học chênh lệch');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  expect(await snapshot(page)).toEqual(before);
});
test('catalog fallback resolves IS207 credits and incomplete metrics identify the missing class instead of a generic unknown', async ({
  page,
}) => {
  await setup(page);
  const lt = section('IS207.R11', 1, '09:00', '09:45'),
    th = section('IS207.R11.1', 1, '10:00', '11:00'),
    other = section('SYN900.R11', 3, '13:00', '13:45'),
    unknown = section('SYN900.R11.1', 4, '13:00', '13:45');
  lt.credits = '';
  th.credits = '';
  th.format = 'HT1';
  th.theoryCode = lt.code;
  unknown.format = 'HT2';
  unknown.theoryCode = other.code;
  unknown.scheduleStatus = 'lecturer_arranged';
  unknown.meetings = [];
  await page.evaluate(
    (sections) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction(
              ['registration_plans', 'timetable_imports'],
              'readwrite',
            );
          tx.objectStore('timetable_imports').put({
            id: 'fallback-source',
            fileName: 'synthetic-fallback.xlsx',
            importedAt: '2026-11-18T00:00:00Z',
            sections,
          });
          for (const [id, codes] of [
            ['F', sections.map((s) => s.code)],
            ['G', sections.slice(0, 2).map((s) => s.code)],
          ] as const)
            tx.objectStore('registration_plans').put({
              id,
              title: 'Synthetic ' + id,
              importId: 'fallback-source',
              selectedCodes: codes,
              createdAt: '2026-11-18T00:00:00Z',
              updatedAt: '2026-11-18T00:00:00Z',
            });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    [lt, th, other, unknown],
  );
  const before = await snapshot(page);
  await page
    .getByRole('button', { name: 'So sánh phương án', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('combobox', { name: 'Phương án A', exact: true })
    .selectOption('F');
  await dialog
    .getByRole('combobox', { name: 'Phương án B', exact: true })
    .selectOption('G');
  const table = dialog.getByRole('table', { name: 'So sánh sáu chỉ số' });
  await expect(
    table.locator('tbody tr').nth(1).locator('td strong'),
  ).toHaveText(['7', '4']);
  await expect(
    table.locator('tbody tr').nth(2).locator('td').first(),
  ).toContainText('2 ngày đã biết');
  await expect(
    table.locator('tbody tr').nth(2).locator('td').first(),
  ).toContainText('SYN900.R11.1');
  await expect(
    table.locator('tbody tr').nth(5).locator('td').first(),
  ).toContainText('Chưa chấm đủ');
  await expect(table.locator('.comparison-score-missing')).toHaveCount(2);
  await table.scrollIntoViewIfNeeded();
  expect(
    await table.evaluate((node) =>
      [...node.querySelectorAll('th,td')].every(
        (cell) => cell.scrollWidth <= cell.clientWidth + 1,
      ),
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath('catalog-partial.png'),
  });
  await dialog
    .getByText('Cách tính điểm và dữ liệu từng môn', { exact: true })
    .click();
  await expect(
    dialog.getByText(/Tra danh mục môn học: 4 tín chỉ/).first(),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  expect(await snapshot(page)).toEqual(before);
});
