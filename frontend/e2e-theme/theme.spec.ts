import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mockThemeWorkspace } from './fixtures';

const root = (page: Page) => page.locator('html');
async function choose(page: Page, value: 'light' | 'dark' | 'system') {
  await page
    .getByRole('combobox', { name: 'Chế độ hiển thị' })
    .selectOption(value);
  await expect(root(page)).toHaveAttribute('data-appearance', value);
}
async function noBrightSurfaces(page: Page) {
  const patches = await page.evaluate(() =>
    Array.from(document.querySelectorAll('body *'))
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        if (
          rect.width < 40 ||
          rect.height < 40 ||
          rect.bottom < 0 ||
          rect.top > innerHeight
        )
          return false;
        const style = getComputedStyle(element);
        if (
          style.visibility === 'hidden' ||
          style.display === 'none' ||
          Number(style.opacity) === 0
        )
          return false;
        const rgb = style.backgroundColor.match(/[\d.]+/g)?.map(Number);
        return (
          rgb &&
          rgb.length >= 3 &&
          (rgb[3] ?? 1) > 0.8 &&
          Math.min(...rgb.slice(0, 3)) > 200
        );
      })
      .map((element) => `${element.tagName}.${element.className}`)
      .slice(0, 15),
  );
  expect(patches).toEqual([]);
}
async function capture(page: Page, name: string, fullPage = true) {
  await page.screenshot({
    path: `../docs/ui-ux/screenshots/dark-navy-${name}.png`,
    fullPage,
    style: '.toast, .skip-link { visibility: hidden !important; }',
  });
}

test('appearance persists, follows OS, synchronizes tabs and paints direct routes before hydration', async ({
  page,
  context,
}) => {
  const { writes } = await mockThemeWorkspace(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/settings');
  const selector = page.getByRole('combobox', { name: 'Chế độ hiển thị' });
  await expect(selector).toHaveValue('system');
  await expect(root(page)).toHaveAttribute('data-theme', 'light');
  await page.evaluate(() =>
    localStorage.setItem('theme-unrelated', 'preserved'),
  );
  await choose(page, 'dark');
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await expect(root(page)).toHaveCSS('color-scheme', 'dark');
  await page.reload();
  await expect(selector).toHaveValue('dark');
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.body) return;
      (window as typeof window & { firstBodyTheme?: string }).firstBodyTheme =
        document.documentElement.dataset.theme;
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/courses/THEME001');
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { firstBodyTheme?: string }).firstBodyTheme,
    ),
  ).toBe('dark');
  await page.goto('/settings');
  await page.emulateMedia({ colorScheme: 'dark' });
  await choose(page, 'light');
  await expect(root(page)).toHaveAttribute('data-theme', 'light');
  await choose(page, 'system');
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root(page)).toHaveAttribute('data-theme', 'light');
  const second = await context.newPage();
  await mockThemeWorkspace(second);
  await second.goto('/settings');
  await choose(page, 'dark');
  await expect(second.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(
    second.getByRole('combobox', { name: 'Chế độ hiển thị' }),
  ).toHaveValue('dark');
  await second.evaluate(() => localStorage.removeItem('myuit:appearance'));
  await expect(selector).toHaveValue('system');
  await choose(page, 'dark');
  await second.evaluate(() => localStorage.clear());
  await expect(selector).toHaveValue('system');
  await page.evaluate(() =>
    localStorage.setItem('theme-unrelated', 'preserved'),
  );
  await choose(page, 'dark');
  expect(
    await page.evaluate(() => localStorage.getItem('theme-unrelated')),
  ).toBe('preserved');
  expect(writes).toEqual([]);
  await second.close();
  await page
    .getByRole('button', { name: 'Thu gọn thanh điều hướng', exact: true })
    .click();
  await expect(root(page)).toHaveAttribute('data-sidebar-collapsed', 'true');
  await page
    .getByRole('button', { name: 'Mở rộng thanh điều hướng', exact: true })
    .click();
  await expect(root(page)).toHaveAttribute('data-sidebar-collapsed', 'false');
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole('button', { name: 'Mở điều hướng', exact: true })
    .click();
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible();
  await noBrightSurfaces(page);
  await menu.getByRole('link', { name: 'Cài đặt', exact: true }).click();
  await expect(menu).toBeHidden();
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  expect(errors).toEqual([]);
});

test('blocked storage still allows an immediate appearance change', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError');
      },
    }),
  );
  await page.emulateMedia({ colorScheme: 'dark' });
  await mockThemeWorkspace(page);
  await page.goto('/settings');
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await choose(page, 'light');
  await expect(root(page)).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
});

test('academic profile retains its approved navy surface in light and dark at all widths', async ({
  page,
}) => {
  await mockThemeWorkspace(page);
  await page.goto('/settings');
  for (const theme of ['light', 'dark'] as const) {
    await choose(page, theme);
    for (const [name, width, height] of [
      ['desktop', 1440, 1000],
      ['laptop', 1366, 900],
      ['tablet', 820, 1180],
      ['mobile', 390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/academic');
      const profile = page.locator('.academic-profile-section');
      await expect(profile).toHaveCSS(
        'background-color',
        theme === 'dark' ? 'rgb(23, 58, 104)' : 'rgb(21, 56, 109)',
      );
      await expect(page.locator('.academic-profile-banner')).toHaveCSS(
        'background-color',
        'rgba(0, 0, 0, 0)',
      );
      await expect(
        profile.getByRole('heading', { name: 'Hồ sơ học tập', exact: true }),
      ).toHaveCSS('color', 'rgb(255, 255, 255)');
      await expect(page.locator('.gpa-summary')).toBeVisible();
      await capture(page, `${name}-${theme}--academic`);
      await page
        .getByRole('button', { name: 'Chỉnh sửa hồ sơ', exact: true })
        .click();
      await page
        .getByRole('combobox', { name: 'Ngành học', exact: true })
        .click();
      await capture(page, `${name}-${theme}-profile-menu`, false);
    }
    await page.goto('/settings');
  }
});

for (const [name, width, height] of [
  ['desktop', 1440, 1000],
  ['laptop', 1366, 900],
  ['tablet', 820, 1180],
  ['mobile', 390, 844],
] as const) {
  test(`all workspaces, portals and semantic states in both themes at ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const { writes } = await mockThemeWorkspace(page);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/settings');
    for (const theme of ['light', 'dark'] as const) {
      await choose(page, theme);
      const background =
        theme === 'dark' ? 'rgb(11, 18, 32)' : 'rgb(244, 248, 255)';
      for (const route of [
        '/',
        '/calendar',
        '/registration-plans',
        '/courses',
        '/courses/THEME001',
        '/academic',
        '/goals',
        '/goals/theme-goal',
        '/settings',
      ]) {
        await page.goto(route);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.locator('.main-column')).toHaveCSS(
          'background-color',
          background,
        );
        await expect(root(page)).toHaveAttribute('data-theme', theme);
        if (route === '/academic') {
          await expect(page.locator('.semester-card').first()).toBeVisible();
          await expect(page.locator('.gpa-summary')).toBeVisible();
          await expect(
            page
              .locator('.semester-card[data-semester="first"] > .panel-heading')
              .first(),
          ).toHaveCSS(
            'background-color',
            theme === 'dark' ? 'rgb(18, 62, 60)' : 'rgb(222, 244, 240)',
          );
          await expect(
            page
              .locator(
                '.semester-card[data-semester="second"] > .panel-heading',
              )
              .first(),
          ).toHaveCSS(
            'background-color',
            theme === 'dark' ? 'rgb(66, 48, 22)' : 'rgb(255, 240, 205)',
          );
        }
        if (route === '/courses')
          await expect(page.locator('.catalog-list')).toBeVisible();
        if (route === '/settings')
          await expect(
            page.getByRole('switch', { name: /Nhắc lịch và sự kiện/ }),
          ).toBeEnabled();
        if (route === '/registration-plans') {
          await page.locator('.planner-course-heading').first().click();
          await page
            .getByRole('checkbox', {
              name: 'Chọn lớp THEME001.R11',
              exact: true,
            })
            .check();
          await page
            .getByRole('checkbox', {
              name: 'Chọn lớp THEME001.R11.1',
              exact: true,
            })
            .check();
          if (width <= 1100)
            await page.getByRole('tab', { name: /Xem lịch/ }).click();
          await expect(page.locator('.semester-lecture').first()).toBeVisible();
          await expect(
            page.locator('.semester-practice').first(),
          ).toBeVisible();
          if (theme === 'dark') {
            await expect(page.locator('.semester-lecture').first()).toHaveCSS(
              'background-color',
              'rgb(23, 54, 95)',
            );
            await expect(page.locator('.semester-practice').first()).toHaveCSS(
              'background-color',
              'rgb(73, 48, 111)',
            );
          }
        }
        if (theme === 'dark') await noBrightSurfaces(page);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await capture(
          page,
          `${name}-${theme}-${route.replaceAll('/', '-') || 'overview'}`,
        );
        if (route === '/registration-plans') {
          await page
            .getByRole('button', { name: 'Mã lớp & Script ĐKHP', exact: true })
            .click();
          await expect(page.getByRole('dialog')).toBeVisible();
          if (theme === 'dark') await noBrightSurfaces(page);
          await capture(page, `${name}-${theme}-code-tools`, false);
          await page.keyboard.press('Escape');
        }
      }
      // All surfaces below render in portals outside the page content.
      await page.goto('/goals');
      const create = page.getByRole('button', {
        name: 'Tạo mục tiêu',
        exact: true,
      });
      await create.focus();
      await expect(create).toBeFocused();
      await expect(create).toHaveCSS('outline-style', 'solid');
      await create.hover();
      await expect(create).toHaveCSS(
        'background-color',
        theme === 'dark' ? 'rgb(49, 105, 229)' : 'rgb(18, 61, 174)',
      );
      await page
        .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
        .click();
      if (theme === 'dark') await noBrightSurfaces(page);
      await capture(page, `${name}-${theme}-goal-form`, false);
      await page.keyboard.press('Escape');
      await page
        .getByRole('button', {
          name: 'Ghi chú Mục tiêu kiểm thử giao diện',
          exact: true,
        })
        .click();
      const dialog = page.getByRole('dialog');
      for (const [rating, color] of [
        [3, 'rgb(185, 44, 65)'],
        [8, 'rgb(29, 104, 79)'],
      ] as const) {
        await dialog
          .getByRole('button', { name: String(rating), exact: true })
          .click();
        if (theme === 'dark')
          await expect(
            dialog.getByRole('button', { name: String(rating), exact: true }),
          ).toHaveCSS('background-color', color);
      }
      await dialog.getByRole('button', { name: '4', exact: true }).click();
      await expect(
        dialog.getByRole('button', { name: '4', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      if (theme === 'dark') await noBrightSurfaces(page);
      await capture(page, `${name}-${theme}-notes`, false);
      await page.keyboard.press('Escape');
      await page
        .getByRole('button', {
          name: 'Lịch học của Mục tiêu kiểm thử giao diện',
          exact: true,
        })
        .click();
      await expect(page.getByLabel('Chú giải lịch học')).toBeVisible();
      for (const band of ['low', 'medium', 'high', 'unrated'])
        await expect(
          page.locator(`.calendar-day.rating-${band}`).first(),
        ).toBeVisible();
      if (theme === 'dark') await noBrightSurfaces(page);
      await capture(page, `${name}-${theme}-goal-calendar`, false);
      await page.keyboard.press('Escape');
      await page.goto('/calendar');
      await page
        .getByRole('button', { name: 'Thêm sự kiện', exact: true })
        .click();
      if (theme === 'dark') await noBrightSurfaces(page);
      await capture(page, `${name}-${theme}-event-form`, false);
      await page.keyboard.press('Escape');
      await page.goto('/academic');
      await page
        .getByRole('button', { name: 'Chỉnh sửa hồ sơ', exact: true })
        .click();
      await page
        .getByRole('combobox', { name: 'Ngành học', exact: true })
        .click();
      await expect(
        page.getByRole('listbox', { name: 'Các ngành học' }),
      ).toBeVisible();
      if (theme === 'dark') await noBrightSurfaces(page);
      await capture(page, `${name}-${theme}-profile-menu`, false);
      await page.keyboard.press('Escape');
      await page.goto('/settings');
      await expect(
        page.getByRole('switch', { name: /Nhắc lịch và sự kiện/ }),
      ).toBeVisible();
      const downloadEvent = page.waitForEvent('download');
      await page
        .getByRole('button', { name: 'Xuất toàn bộ dữ liệu', exact: true })
        .click();
      const download = await downloadEvent;
      expect(
        JSON.parse(await readFile((await download.path())!, 'utf8')),
      ).toEqual({ synthetic: true, themeIndependent: true });
      await page
        .getByRole('button', {
          name: 'Xóa toàn bộ dữ liệu cá nhân',
          exact: true,
        })
        .click();
      await expect(
        dialog.getByRole('button', {
          name: 'Xác nhận xóa dữ liệu',
          exact: true,
        }),
      ).toBeDisabled();
      if (theme === 'dark') await noBrightSurfaces(page);
      await capture(page, `${name}-${theme}-delete-confirm`, false);
      await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
      for (const authRoute of ['/login', '/register']) {
        await page.goto(authRoute);
        await expect(page.locator('.auth-layout')).toBeVisible();
        await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
        if (theme === 'dark') await noBrightSurfaces(page);
        await capture(page, `${name}-${theme}-${authRoute.slice(1)}`);
      }
      await page.goto('/settings');
    }
    expect(
      writes.every(
        (path) => path === 'POST /timetable-imports/theme-import/preview',
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}
