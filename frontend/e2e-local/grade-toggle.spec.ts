import { test, expect } from '@playwright/test';
import {
  emptyPlan,
  type PlanAttempt,
} from '../src/domain/academic/semester-plan.rules';

test('one-click grade toggles preserve scores, GPA, empty mode and independent records after save', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/academic');
  await expect(
    page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
  ).toBeVisible();
  const base: PlanAttempt = {
    id: 'toggle',
    courseCode: 'SYN',
    courseName: 'Synthetic',
    semester: 1,
    credits: 3,
    lectureCredits: null,
    practiceCredits: null,
    actual: null,
    expected: 8,
    kind: 'numeric',
    result: 'unknown',
    attemptType: 'initial',
    catalogCode: null,
    programId: null,
  };
  const plan = {
    ...emptyPlan(),
    attempts: [
      base,
      {
        ...base,
        id: 'empty',
        courseCode: 'EMPTY',
        expected: null,
        semester: 2,
      },
      {
        ...base,
        id: 'both',
        courseCode: 'BOTH',
        actual: 7,
        expected: 9,
        semester: 2,
      },
    ],
  };
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction('academic_plans', 'readwrite');
          tx.objectStore('academic_plans').put({
            ...value,
            id: 'default',
            revision: 4,
            updatedAt: new Date().toISOString(),
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    plan,
  );
  await page.reload();
  const row = (code: string) =>
    page.locator('.semester-card tbody tr').filter({
      has: page.locator('.academic-course-code', {
        hasText: new RegExp(`^${code}$`),
      }),
    });
  const score = row('SYN'),
    empty = row('EMPTY'),
    both = row('BOTH');
  const toggle = score.locator('.semester-grade-type');
  const gpa = page.locator('.gpa-summary');
  await expect(gpa.locator('dd').first()).toHaveText('7.00');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(score.getByRole('spinbutton')).toHaveValue('8');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByText(
      'Có thay đổi chưa lưu. Bấm Lưu kế hoạch trước khi chuyển trang.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(gpa.locator('dd').first()).toHaveText('7.50');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(gpa.locator('dd').first()).toHaveText('7.00');
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < 4; i++) {
    await toggle.click();
    await expect(score.getByRole('spinbutton')).toHaveValue('8');
    await expect(toggle).toHaveAttribute(
      'aria-pressed',
      i % 2 ? 'true' : 'false',
    );
  }
  await empty.locator('.semester-grade-type').click();
  await expect(empty.getByRole('spinbutton')).toHaveValue('');
  await both.locator('.semester-grade-type').click();
  await expect(both.getByRole('spinbutton')).toHaveValue('9');
  await expect(both.getByText('GPA ưu tiên thực tế')).toBeVisible();
  await expect(gpa.locator('dd').first()).toHaveText('7.50');
  await expect(gpa.locator('.gpa-projected dd')).toHaveText('7.50');
  await page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }).click();
  await expect(
    page.getByText('Đã lưu kế hoạch học kỳ.', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(score.getByRole('spinbutton')).toHaveValue('8');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(empty.locator('.semester-grade-type')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(empty.getByRole('spinbutton')).toHaveValue('');
  await expect(both.getByRole('spinbutton')).toHaveValue('9');
  await both.locator('.semester-grade-type').click();
  await expect(both.getByRole('spinbutton')).toHaveValue('7');
  await both.locator('.semester-grade-type').click();
  await expect(gpa.locator('dd').first()).toHaveText('7.50');
  const widths = testInfo.project.name === 'desktop' ? [1440, 768] : [390];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(
        (value) => document.documentElement.setAttribute('data-theme', value),
        theme,
      );
      await expect(toggle).toBeVisible();
      const geometry = await toggle.evaluate((element) => {
        const style = getComputedStyle(element),
          box = element.getBoundingClientRect();
        const cell = element.closest('td')!.getBoundingClientRect();
        return {
          font: parseFloat(style.fontSize),
          fits:
            box.right <= cell.right &&
            element.scrollWidth <= element.clientWidth,
          height: box.height,
          color: style.color,
          background: style.backgroundColor,
        };
      });
      expect(geometry.font).toBeGreaterThanOrEqual(12);
      expect(geometry.height).toBeGreaterThanOrEqual(28);
      expect(geometry.fits).toBe(true);
      const projectedColor = await both
        .locator('.semester-grade-type')
        .evaluate((element) => getComputedStyle(element).color);
      expect(geometry.color).not.toBe(projectedColor);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: testInfo.outputPath(`toggle-${width}-${theme}.png`),
        fullPage: true,
      });
    }
  }
  expect(errors).toEqual([]);
});
