import { test, expect, type Page } from '@playwright/test';
import { teachingDataset } from '../src/static-data/teaching-plans';

const selector = (page: Page) =>
  page.getByRole('region', {
    name: 'Kế hoạch giảng dạy tham khảo',
    exact: true,
  });
async function stored(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{
        attempts: {
          id: string;
          courseCode: string;
          courseName: string;
          actual: number | null;
          semester: number;
        }[];
        teaching: { programId: string; specializationId: string };
        semesterCount: number;
      }>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction('academic_plans'),
            req = tx.objectStore('academic_plans').get('default');
          tx.oncomplete = () => {
            resolve(req.result);
            db.close();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
}
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});
test('legacy saved major and graded plan hydrate without automatic regeneration', async ({
  page,
}) => {
  await page.goto('/academic');
  await expect(
    selector(page).getByRole('combobox', { name: 'Ngành học', exact: true }),
  ).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction(['profile', 'academic_plans'], 'readwrite');
          const now = new Date().toISOString();
          tx.objectStore('profile').put({
            id: 'current',
            displayName: '',
            timezone: 'Asia/Ho_Chi_Minh',
            curriculumId: 'software-engineering',
            specializationId: null,
            curriculumVersionId: null,
            academicCohort: null,
            seminarCourseCodes: [],
            createdAt: now,
            updatedAt: now,
          });
          tx.objectStore('academic_plans').put({
            id: 'default',
            version: 1,
            semesterCount: 10,
            target: 8,
            revision: 1,
            updatedAt: now,
            attempts: [
              {
                id: 'legacy-personal',
                courseCode: 'SYNTHETIC-PERSONAL',
                courseName: 'Synthetic legacy grade',
                semester: 9,
                credits: 3,
                lectureCredits: null,
                practiceCredits: null,
                actual: 8.5,
                expected: null,
                kind: 'numeric',
                result: 'unknown',
                attemptType: 'initial',
                catalogCode: null,
                programId: null,
              },
            ],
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
  const before = await stored(page);
  await page.reload();
  await expect(
    selector(page).getByRole('combobox', { name: 'Ngành học', exact: true }),
  ).toHaveValue('ky-thuat-phan-mem');
  expect(await stored(page)).toEqual(before);
  await selector(page)
    .getByRole('button', { name: 'Xem gợi ý cho ngành đã lưu', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Hủy đổi ngành', exact: true })
    .click();
  expect(await stored(page)).toEqual(before);
});
test('failed automatic generation reports storage error and keeps committed records unchanged', async ({
  page,
}) => {
  await page.goto('/academic');
  await expect(
    selector(page).getByRole('combobox', { name: 'Ngành học', exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'academic_plans')
        throw new DOMException('Academic quota fixture', 'QuotaExceededError');
      return put.apply(this, args);
    };
  });
  await selector(page)
    .getByRole('combobox', { name: 'Ngành học', exact: true })
    .selectOption('khoa-hoc-may-tinh');
  await expect(
    page.locator('.semester-planner .form-error[role="alert"]'),
  ).toContainText('Academic quota fixture');
  await expect(
    selector(page).getByRole('combobox', { name: 'Ngành học', exact: true }),
  ).toHaveValue('');
  expect(await stored(page)).toBeUndefined();
  await expect(page.locator('.semester-card tbody tr')).toHaveCount(0);
});
test('teaching plan survives an isolated Chromium browser restart', async ({
  playwright,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop',
    'One persistent profile exercises the browser restart boundary.',
  );
  const directory = testInfo.outputPath('isolated-academic-profile');
  const launch = async () => {
    const context = await playwright.chromium.launchPersistentContext(
      directory,
      { headless: true },
    );
    await context.route('**/api/**', (route) => route.abort());
    return context;
  };
  let context = await launch();
  try {
    const page = context.pages()[0]!;
    await page.goto('http://127.0.0.1:3410/academic');
    await selector(page)
      .getByRole('combobox', { name: 'Ngành học', exact: true })
      .selectOption('khoa-hoc-may-tinh');
    await expect
      .poll(async () => (await stored(page))?.teaching?.programId)
      .toBe('khoa-hoc-may-tinh');
    const before = await stored(page);
    await context.close();
    context = await launch();
    const reopened = context.pages()[0]!;
    await reopened.goto('http://127.0.0.1:3410/academic');
    await expect(
      selector(reopened).getByRole('combobox', {
        name: 'Ngành học',
        exact: true,
      }),
    ).toHaveValue('khoa-hoc-may-tinh');
    expect(await stored(reopened)).toEqual(before);
  } finally {
    await context.close();
  }
});
test('all 12 majors generate, persist on reload and supply the correct course picker without backend', async ({
  page,
}) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // A fresh isolated context per major; never clear an owner browser database.
  for (const program of teachingDataset.programs) {
    const context = await page
      .context()
      .browser()!
      .newContext({ viewport: page.viewportSize() });
    const p = await context.newPage();
    await p.route('**/api/**', (route) => route.abort());
    p.on('pageerror', (error) => errors.push(error.message));
    await p.goto('/academic');
    await selector(p)
      .getByRole('combobox', { name: 'Ngành học', exact: true })
      .selectOption(program.id);
    if (program.id === 'he-thong-thong-tin') {
      await expect(p.locator('.semester-card tbody tr')).toHaveCount(0);
      await selector(p)
        .getByRole('combobox', { name: 'Chuyên ngành', exact: true })
        .selectOption('is-management');
    }
    await expect
      .poll(async () => (await stored(p))?.teaching?.programId)
      .toBe(program.id);
    const before = await stored(p);
    expect(before.attempts.length).toBeGreaterThan(0);
    await p.reload();
    await expect(
      selector(p).getByRole('combobox', { name: 'Ngành học', exact: true }),
    ).toHaveValue(program.id);
    expect(await stored(p)).toEqual(before);
    await expect(p.locator('.semester-card')).toHaveCount(before.semesterCount);
    await p
      .getByRole('button', { name: 'Thêm môn học', exact: true })
      .first()
      .click();
    await expect(
      p.getByRole('dialog').getByRole('checkbox').first(),
    ).toBeVisible();
    await expect(p.getByRole('dialog')).toContainText(
      before.attempts[0]!.courseCode,
    );
    await context.close();
  }
  expect(errors).toEqual([]);
});
test('grades and moves survive reload; cancel preserves selection and merge preserves original records', async ({
  page,
}) => {
  await page.goto('/academic');
  await selector(page)
    .getByRole('combobox', { name: 'Ngành học', exact: true })
    .selectOption('khoa-hoc-may-tinh');
  await expect
    .poll(async () => (await stored(page))?.teaching?.programId)
    .toBe('khoa-hoc-may-tinh');
  const row = page
    .locator('.semester-card tbody tr')
    .filter({ hasText: 'IT001' })
    .first();
  await row
    .getByRole('button', { name: 'Sửa lần học IT001', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('combobox', { name: 'Loại điểm', exact: true })
    .selectOption('actual');
  await dialog
    .getByRole('spinbutton', { name: 'Điểm cuối môn (0–10)', exact: true })
    .fill('8.5');
  await dialog
    .getByRole('combobox', { name: 'Học kỳ', exact: true })
    .selectOption('2');
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }).click();
  await expect
    .poll(
      async () =>
        (await stored(page)).attempts.find((a) => a.courseCode === 'IT001')
          ?.actual,
    )
    .toBe(8.5);
  await page.reload();
  await expect(
    selector(page).getByRole('combobox', { name: 'Ngành học', exact: true }),
  ).toHaveValue('khoa-hoc-may-tinh');
  const before = await stored(page);
  expect(before.attempts.find((a) => a.courseCode === 'IT001')?.semester).toBe(
    2,
  );
  await selector(page)
    .getByRole('combobox', { name: 'Ngành học', exact: true })
    .selectOption('ky-thuat-phan-mem');
  await expect(
    page.getByRole('dialog', { name: 'Xem trước thay đổi ngành học' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Hủy đổi ngành', exact: true })
    .click();
  expect(await stored(page)).toEqual(before);
  await expect(
    selector(page).getByRole('combobox', { name: 'Ngành học', exact: true }),
  ).toHaveValue('khoa-hoc-may-tinh');
  await selector(page)
    .getByRole('combobox', { name: 'Ngành học', exact: true })
    .selectOption('ky-thuat-phan-mem');
  await page
    .getByRole('button', {
      name: 'Giữ dữ liệu, thêm gợi ý còn thiếu',
      exact: true,
    })
    .click();
  await expect
    .poll(async () => (await stored(page)).teaching.programId)
    .toBe('ky-thuat-phan-mem');
  const after = await stored(page);
  for (const record of before.attempts)
    expect(after.attempts.find((a) => a.id === record.id)).toEqual(record);
});
