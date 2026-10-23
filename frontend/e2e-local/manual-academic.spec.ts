import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { teachingDataset } from '../src/static-data/teaching-plans';
import { applyTeaching } from '../src/domain/academic/teaching-plan.rules';
import { emptyPlan } from '../src/domain/academic/semester-plan.rules';
async function stored(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{
        attempts: {
          id: string;
          courseCode: string;
          actual: number | null;
          semester: number;
          creditsUnknown?: boolean;
          attemptType: string;
        }[];
        semesterCount: number;
      }>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction('academic_plans'),
            request = tx.objectStore('academic_plans').get('default');
          tx.oncomplete = () => {
            resolve(request.result);
            db.close();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
}
async function picker(page: Page) {
  await page
    .getByRole('button', { name: 'Thêm môn học', exact: true })
    .first()
    .click();
  return page.getByRole('dialog');
}
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});
test('full catalog is available without profile and multi-selection survives searches', async ({
  page,
}) => {
  await page.goto('/academic');
  await expect(
    page.getByRole('heading', { name: 'Hướng dẫn sử dụng', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('combobox', { name: /Ngành học|Chuyên ngành|Năm nhập học/ }),
  ).toHaveCount(0);
  await expect(
    page.getByText('Hồ sơ và học kỳ hiện tại (tùy chọn)', { exact: true }),
  ).toHaveCount(0);
  const dialog = await picker(page);
  for (const code of ['IS216', 'IT001', 'CS114', 'CE124', 'SE104']) {
    await dialog.getByRole('searchbox').fill(code.toLowerCase());
    await expect(dialog.getByRole('checkbox')).toHaveCount(1);
    await dialog.getByRole('checkbox').check();
  }
  await dialog.getByRole('searchbox').fill('lap trinh');
  await expect(dialog.getByRole('checkbox', { name: /IS216/ })).toBeChecked();
  await dialog
    .getByRole('button', { name: 'Thêm 5 môn đã chọn', exact: true })
    .click();
  await page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }).click();
  await expect.poll(async () => (await stored(page))?.attempts.length).toBe(5);
  const before = await stored(page);
  await page.reload();
  await expect(page.locator('.semester-card tbody tr')).toHaveCount(5);
  for (const className of ['academic-course-code', 'academic-course-name']) {
    expect(
      await page
        .locator('.' + className)
        .first()
        .evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
    ).toBeGreaterThanOrEqual(15);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(await stored(page)).toEqual(before);
});
test('all twelve legacy generated plans and conflicting old profiles remain unchanged on hydration', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto('/academic');
  await expect(
    page.getByRole('button', { name: 'Thêm môn học', exact: true }).first(),
  ).toBeVisible();
  for (const program of teachingDataset.programs) {
    const plan = applyTeaching(
      teachingDataset,
      emptyPlan(),
      program.id,
      program.id === 'he-thong-thong-tin' ? 'is-healthcare' : '',
    );
    plan.attempts[0]!.actual = 8.5;
    plan.target = 8;
    if (program.id === 'khoa-hoc-may-tinh')
      plan.teaching!.programId = 'retired-source-id';
    await page.evaluate(
      (value) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('myuit_local_v1', 1);
          open.onsuccess = () => {
            const db = open.result,
              tx = db.transaction(['academic_plans', 'profile'], 'readwrite'),
              now = new Date().toISOString();
            tx.objectStore('academic_plans').put({
              ...value,
              id: 'default',
              revision: 7,
              updatedAt: now,
            });
            tx.objectStore('profile').put({
              id: 'current',
              displayName: '',
              timezone: 'Asia/Ho_Chi_Minh',
              curriculumId: 'information-systems',
              specializationId: 'is-management',
              curriculumVersionId: 'uit-is-2024-management',
              academicCohort: '2024',
              seminarCourseCodes: [],
              createdAt: now,
              updatedAt: now,
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
          open.onerror = () => reject(open.error);
        }),
      plan,
    );
    const before = await stored(page);
    await page.reload();
    await expect(page.locator('.semester-card tbody tr')).toHaveCount(
      before.attempts.length,
    );
    expect(await stored(page)).toEqual(before);
    const dialog = await picker(page);
    await dialog.getByRole('searchbox').fill('IS216');
    await expect(dialog.getByRole('checkbox', { name: /IS216/ })).toBeVisible();
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  }
});
test('grade editing, moves, intentional repeats and an uncoded course persist without template actions', async ({
  page,
}) => {
  await page.goto('/academic');
  let dialog = await picker(page);
  await dialog.getByRole('searchbox').fill('IT001');
  await dialog.getByRole('checkbox').check();
  await dialog
    .getByRole('button', { name: 'Thêm 1 môn đã chọn', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Sửa lần học IT001', exact: true })
    .click();
  dialog = page.getByRole('dialog');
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
  dialog = await picker(page);
  await dialog.getByRole('searchbox').fill('IT001');
  await dialog.getByRole('checkbox').check();
  await dialog
    .getByRole('button', { name: 'Thêm 1 môn đã chọn', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Thêm lần học khác' }),
  ).toContainText('Kỳ 2 – Năm 1');
  await page
    .getByRole('button', { name: 'Hủy thêm lần học', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Thêm 1 môn đã chọn', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('combobox', { name: 'Loại lần học', exact: true })
    .selectOption('improvement');
  await page
    .getByRole('button', { name: 'Thêm lần học có chủ đích', exact: true })
    .click();
  dialog = await picker(page);
  await dialog
    .getByRole('button', { name: 'Nhập môn thủ công', exact: true })
    .click();
  dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tên môn', { exact: true })
    .fill('Synthetic course without a known code');
  await dialog.getByRole('checkbox', { name: /Chưa rõ tín chỉ/ }).check();
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }).click();
  await expect.poll(async () => (await stored(page))?.attempts.length).toBe(3);
  const before = await stored(page);
  expect(before.attempts[0]).toEqual(
    expect.objectContaining({ actual: 8.5, semester: 2 }),
  );
  expect(before.attempts[1]!.attemptType).toBe('improvement');
  expect(before.attempts[0]!.id).not.toBe(before.attempts[1]!.id);
  expect(before.attempts[2]).toEqual(
    expect.objectContaining({ courseCode: '', creditsUnknown: true }),
  );
  await page.reload();
  await expect(page.locator('.semester-card tbody tr')).toHaveCount(3);
  expect(await stored(page)).toEqual(before);
});
test('registration toolbar, typography and timetable details remain readable in both themes', async ({
  page,
}) => {
  await page.goto('/registration-plans');
  const toolbar = page.getByLabel('Lưu và xác nhận phương án', { exact: true });
  await expect(
    toolbar.getByText('Nhớ lưu lại phương án để reload trang không bị mất', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    toolbar.getByText(
      'Xác nhận các môn học đã đăng ký được có thể xuất hiện trong thời khóa biểu',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    toolbar.getByRole('button', { name: 'Lưu phương án', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Lưu phương án', exact: true }),
  ).toHaveCount(1);
  expect(
    await toolbar.evaluate(
      (element) => element.nextElementSibling?.querySelector('h2')?.textContent,
    ),
  ).toBe('Thời khóa biểu học kỳ');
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
  const previewTab = page.getByRole('tab', { name: /^Xem lịch/ });
  if (await previewTab.isVisible()) await previewTab.click();
  for (const theme of ['light', 'dark']) {
    await page.evaluate(
      (value) => document.documentElement.setAttribute('data-theme', value),
      theme,
    );
    const block = page.locator(
      '.planner-calendar .semester-block[data-section="ONLY001.R11"]',
    );
    await expect(block).toBeVisible();
    expect(
      await page
        .locator('.planner-section-choice strong')
        .first()
        .evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
    ).toBeGreaterThanOrEqual(16);
    expect(
      await block
        .locator('.semester-class-code')
        .evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
    ).toBeGreaterThanOrEqual(14);
    await block.click();
    await expect(page.getByRole('dialog')).toContainText('ONLY001.R11');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Đóng', exact: true })
      .click();
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
