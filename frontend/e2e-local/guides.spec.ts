import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { guides } from '../src/components/ui/guides/guide-data';

async function snapshot(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown[]>>((resolve, reject) => {
        const open = indexedDB.open('myuit_local_v1', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result,
            names = Array.from(db.objectStoreNames);
          const tx = db.transaction(names),
            values: Record<string, unknown[]> = {};
          for (const name of names) {
            const request = tx.objectStore(name).getAll();
            request.onsuccess = () => {
              values[name] = request.result;
            };
          }
          tx.oncomplete = () => {
            db.close();
            resolve(values);
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

for (const [id, route] of [
  ['registration', '/registration-plans'],
  ['academic', '/academic'],
  ['goals', '/goals'],
] as const) {
  test(`${id} guide is a scrollable accessible document with original images and no data writes`, async ({
    page,
  }, testInfo) => {
    const definition = guides[id];
    const errors: string[] = [],
      requested: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (request.url().includes('/guides/'))
        requested.push(new URL(request.url()).pathname);
    });
    await page.goto(route);
    const trigger = page.getByRole('button', {
      name: 'Hướng dẫn sử dụng',
      exact: true,
    });
    await expect(trigger).toBeVisible();
    expect(requested).toEqual([]);
    if (id === 'academic')
      await expect(page.locator('.academic-guide')).toHaveCount(0);
    const before = await snapshot(page);
    const widths = testInfo.project.name === 'desktop' ? [1440, 768] : [390];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ['light', 'dark']) {
        await page.evaluate(
          (value) => document.documentElement.setAttribute('data-theme', value),
          theme,
        );
        await trigger.focus();
        await page.keyboard.press(theme === 'light' ? 'Enter' : 'Space');
        const dialog = page.getByRole('dialog', {
          name: definition.title,
          exact: true,
        });
        await expect(dialog).toBeVisible();
        await expect(dialog.locator('.guide-step')).toHaveCount(
          definition.steps.length,
        );
        await expect(dialog.getByRole('img')).toHaveCount(
          definition.steps.length,
        );
        await expect(
          dialog.getByRole('button', { name: /^(Trước|Tiếp|Next|Previous)$/ }),
        ).toHaveCount(0);
        const body = dialog.getByRole('region', { name: 'Các bước hướng dẫn' });
        await expect(body).toBeFocused();
        expect(await body.evaluate((element) => element.scrollTop)).toBe(0);
        const headerBefore = await dialog
          .locator('.guide-header')
          .boundingBox();
        const footerBefore = await dialog
          .locator('.guide-footer')
          .boundingBox();
        const backgroundScroll = await page.evaluate(() => scrollY);
        await page.keyboard.press('PageDown');
        await expect
          .poll(() => body.evaluate((element) => element.scrollTop))
          .toBeGreaterThan(0);
        for (let i = 0; i < definition.steps.length; i++) {
          const image = dialog.getByRole('img').nth(i);
          const step = definition.steps[i]!;
          await expect(image).toHaveAttribute('src', step.imageSrc);
          await expect(image).toHaveAttribute('alt', step.imageAlt);
          await image.scrollIntoViewIfNeeded();
          await expect
            .poll(() =>
              image.evaluate(
                (element: HTMLImageElement) =>
                  element.complete &&
                  element.naturalWidth === 1920 &&
                  element.naturalHeight === 1080,
              ),
            )
            .toBe(true);
          const dimensions = await image.evaluate((element) => {
            const box = element.getBoundingClientRect();
            return {
              ratio: box.width / box.height,
              fit: getComputedStyle(element).objectFit,
            };
          });
          expect(dimensions.ratio).toBeCloseTo(16 / 9, 1);
          expect(dimensions.fit).toBe('contain');
        }
        await body.hover();
        await page.mouse.wheel(0, 4000);
        await expect(
          dialog.getByRole('button', { name: 'Đã hiểu', exact: true }),
        ).toBeInViewport();
        await expect(
          dialog.getByRole('button', { name: 'Đóng hướng dẫn', exact: true }),
        ).toBeInViewport();
        expect(await dialog.locator('.guide-header').boundingBox()).toEqual(
          headerBefore,
        );
        expect(await dialog.locator('.guide-footer').boundingBox()).toEqual(
          footerBefore,
        );
        expect(await page.evaluate(() => scrollY)).toBe(backgroundScroll);
        expect(
          await dialog.evaluate(
            (element) => element.scrollWidth <= element.clientWidth,
          ),
        ).toBe(true);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: testInfo.outputPath(`${id}-${width}-${theme}.png`),
        });
        // Tab and Shift+Tab stay inside the dialog, including after the footer.
        await dialog
          .getByRole('button', { name: 'Đã hiểu', exact: true })
          .focus();
        await page.keyboard.press('Tab');
        expect(
          await dialog.evaluate((element) =>
            element.contains(document.activeElement),
          ),
        ).toBe(true);
        await page.keyboard.press('Shift+Tab');
        expect(
          await dialog.evaluate((element) =>
            element.contains(document.activeElement),
          ),
        ).toBe(true);
        await dialog
          .getByRole('button', { name: 'Đã hiểu', exact: true })
          .click();
        await expect(dialog).toHaveCount(0);
        await expect(trigger).toBeFocused();
        await trigger.click();
        expect(await body.evaluate((element) => element.scrollTop)).toBe(0);
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);
        await expect(trigger).toBeFocused();
        await trigger.click();
        await dialog
          .getByRole('button', { name: 'Đóng hướng dẫn', exact: true })
          .click();
        await expect(trigger).toBeFocused();
      }
    }
    expect(requested.every((path) => path.startsWith(`/guides/${id}/`))).toBe(
      true,
    );
    expect(await snapshot(page)).toEqual(before);
    expect(errors).toEqual([]);
  });
}

test('guide dismissal leaves import/save, course/grade and goal journal/check-in workflows usable', async ({
  page,
}) => {
  const dialog = page.getByRole('dialog');
  const dismiss = async () => {
    await page
      .getByRole('button', { name: 'Hướng dẫn sử dụng', exact: true })
      .click();
    await dialog.getByRole('button', { name: 'Đã hiểu', exact: true }).click();
  };
  await page.goto('/registration-plans');
  await dismiss();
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
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(
    page.getByText('Đã lưu phương án', { exact: true }),
  ).toBeVisible();
  expect((await snapshot(page)).registration_plans).toHaveLength(1);
  await page.goto('/academic');
  await dismiss();
  await page
    .getByRole('button', { name: 'Thêm môn học', exact: true })
    .first()
    .click();
  await dialog.getByRole('searchbox').fill('IT001');
  await dialog.getByRole('checkbox').check();
  await dialog
    .getByRole('button', { name: 'Thêm 1 môn đã chọn', exact: true })
    .click();
  const grade = page.getByRole('spinbutton', {
    name: 'Điểm dự kiến IT001',
    exact: true,
  });
  await grade.fill('8');
  await page.locator('.semester-grade-type').click();
  await expect(
    page.getByRole('spinbutton', { name: 'Điểm thực tế IT001', exact: true }),
  ).toHaveValue('8');
  await page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }).click();
  await expect(
    page.getByText('Đã lưu kế hoạch học kỳ.', { exact: true }),
  ).toBeVisible();
  await page.goto('/goals');
  await dismiss();
  await page
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .first()
    .click();
  await dialog.getByLabel('Tên mục tiêu').fill('Synthetic guide smoke goal');
  await dialog
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page
    .getByRole('button', {
      name: 'Ghi chú Synthetic guide smoke goal',
      exact: true,
    })
    .click();
  await dialog
    .getByLabel('Ghi chú', { exact: true })
    .fill('Synthetic independent note');
  await dialog.getByRole('button', { name: '8', exact: true }).click();
  await dialog
    .getByRole('button', { name: 'Lưu ghi chú', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Điểm danh hôm nay', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Điểm danh hôm nay', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Đã học hôm nay', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Đã học hôm nay', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Điểm danh hôm nay', exact: true }),
  ).toBeVisible();
  const goal = (await snapshot(page)).goals![0] as {
    entries: { note: string; rating: number; checkedIn: boolean }[];
  };
  expect(goal.entries).toEqual([
    expect.objectContaining({
      note: 'Synthetic independent note',
      rating: 8,
      checkedIn: false,
    }),
  ]);
});
