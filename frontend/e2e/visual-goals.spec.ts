import { test, expect } from '@playwright/test';

for (const [name, width, height] of [
  ['desktop', 1440, 1000],
  ['laptop', 1366, 900],
  ['tablet', 820, 1180],
  ['mobile', 390, 844],
] as const) {
  test(`goal assessment, history and shared surfaces at ${name}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/goals');
    await page
      .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    const today = await dialog.getByLabel('Ngày bắt đầu').inputValue();
    const shift = (days: number) =>
      new Date(Date.parse(`${today}T12:00:00Z`) + days * 86400000)
        .toISOString()
        .slice(0, 10);
    await dialog.getByLabel('Tên mục tiêu').fill('Kiểm thử màu và ghi chú');
    await dialog.getByLabel('Ngày bắt đầu').fill(shift(-6));
    await dialog.getByLabel('Ngày kết thúc').fill(shift(10));
    await dialog
      .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
      .click();
    const card = page
      .locator('.goal-card')
      .filter({ hasText: 'Kiểm thử màu và ghi chú' });
    await expect(card.locator('.week-cell.today')).toHaveCount(1);
    await expect(card.locator('.week-cell.missed')).toHaveCount(6);
    await expect(
      card.getByRole('button', { name: 'Điểm danh hôm nay', exact: true }),
    ).toHaveCSS('background-color', 'rgb(35, 129, 91)');
    await card
      .getByRole('button', { name: 'Điểm danh hôm nay', exact: true })
      .click();
    await expect(card.locator('.week-cell.rating-unrated')).toHaveCount(1);
    await expect(
      card.getByRole('button', { name: 'Đã học hôm nay' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await card
      .getByRole('button', {
        name: 'Ghi chú Kiểm thử màu và ghi chú',
        exact: true,
      })
      .click();
    const notes = dialog.getByRole('textbox', { name: 'Ghi chú', exact: true });
    await expect(notes).toHaveAttribute(
      'placeholder',
      'Hôm nay tôi đã học được mục A, hiểu được cái B',
    );
    expect(
      await notes.evaluate((element) => element.getBoundingClientRect().height),
    ).toBeGreaterThanOrEqual(132);
    await notes.fill('Nội dung giữ lại khi bỏ điểm danh.');
    for (const [rating, band, color] of [
      [1, 'low', 'rgb(185, 28, 28)'],
      [3, 'low', 'rgb(185, 28, 28)'],
      [4, 'medium', 'rgb(180, 83, 9)'],
      [7, 'medium', 'rgb(180, 83, 9)'],
      [8, 'high', 'rgb(35, 129, 91)'],
      [10, 'high', 'rgb(35, 129, 91)'],
    ] as const) {
      const choice = dialog.getByRole('button', {
        name: String(rating),
        exact: true,
      });
      await choice.focus();
      await page.keyboard.press('Space');
      await expect(choice).toHaveCSS('background-color', color);
      await expect(
        dialog.locator('.rating-options [aria-pressed="true"]'),
      ).toHaveCount(1);
      await dialog
        .getByRole('button', { name: 'Lưu ghi chú', exact: true })
        .click();
      await expect(card.locator(`.week-cell.rating-${band}`)).toHaveCount(1);
      await card
        .getByRole('button', {
          name: 'Ghi chú Kiểm thử màu và ghi chú',
          exact: true,
        })
        .click();
      await expect(notes).toHaveValue('Nội dung giữ lại khi bỏ điểm danh.');
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
    }
    await page.screenshot({
      path: `../docs/ui-ux/screenshots/visual-goals-${name}-notes.png`,
      fullPage: false,
    });
    await dialog.getByRole('button', { name: '10', exact: true }).click();
    await expect(
      dialog.locator('.rating-options [aria-pressed="true"]'),
    ).toHaveCount(0);
    await dialog
      .getByRole('button', { name: 'Lưu ghi chú', exact: true })
      .click();
    await expect(card.locator('.week-cell.rating-unrated')).toHaveCount(1);
    await card.getByRole('button', { name: 'Đã học hôm nay' }).click();
    await expect(card.locator('.week-cell.today')).toHaveCount(1);
    await card
      .getByRole('button', { name: 'Chỉnh sửa Kiểm thử màu và ghi chú' })
      .click();
    await dialog.getByLabel('Mô tả').fill('Mô tả đã chỉnh sửa');
    await dialog
      .getByRole('button', { name: 'Lưu thay đổi', exact: true })
      .click();
    await expect(card).toContainText('Mô tả đã chỉnh sửa');
    // Backdated attendance and ratings are distinct from notes-only entries.
    const yesterday = card.locator('.week-cell').nth(5);
    await yesterday.click();
    await dialog
      .getByRole('button', { name: 'Điểm danh', exact: true })
      .click();
    await dialog.getByRole('button', { name: '3', exact: true }).click();
    await dialog
      .getByRole('button', { name: 'Lưu ghi chú', exact: true })
      .click();
    await expect(yesterday).toHaveClass(/rating-low/);
    await expect(yesterday.locator('svg')).toBeVisible();
    await expect(card.locator('.goal-stats').first()).toContainText('1 ngày');
    await card
      .getByRole('button', { name: 'Lịch học của Kiểm thử màu và ghi chú' })
      .click();
    await expect(page.getByLabel('Chú giải lịch học')).toBeVisible();
    await expect(page.locator('.calendar-day.today')).toHaveCount(1);
    await expect(
      page.locator('.calendar-day.unavailable').last(),
    ).toBeDisabled();
    await page.screenshot({
      path: `../docs/ui-ux/screenshots/visual-goals-${name}-calendar.png`,
      fullPage: false,
    });
    await page
      .getByRole('button', { name: 'Đóng lịch học', exact: true })
      .click();
    await card.getByRole('link').click();
    await expect(page.locator('.journal-history')).toContainText(
      'Nội dung giữ lại khi bỏ điểm danh.',
    );
    const detail = page.locator('.goal-card');
    await detail
      .getByRole('button', { name: 'Hoàn thành mục tiêu', exact: true })
      .click();
    await dialog
      .getByRole('button', { name: 'Xác nhận hoàn thành', exact: true })
      .click();
    await expect(detail).toContainText('Đã hoàn thành');
    await expect(detail.locator('.week-cell.rating-low')).toHaveCount(1);
    await detail
      .getByRole('button', { name: 'Mở lại mục tiêu', exact: true })
      .click();
    await dialog
      .getByRole('button', { name: 'Xác nhận mở lại', exact: true })
      .click();
    await expect(detail).toContainText('Đang học');
    await page.screenshot({
      path: `../docs/ui-ux/screenshots/visual-goals-${name}.png`,
      fullPage: true,
    });
    for (const route of [
      '/',
      '/goals',
      '/calendar',
      '/registration-plans',
      '/courses',
      '/academic',
      '/settings',
    ]) {
      await page.goto(route);
      await expect(
        page.getByRole('main').getByRole('heading').first(),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(page.locator('.main-column')).toHaveCSS(
        'background-color',
        'rgb(244, 248, 255)',
      );
      await page.screenshot({
        path: `../docs/ui-ux/screenshots/visual-goals-${name}-route-${route.replaceAll('/', '') || 'overview'}.png`,
        fullPage: true,
      });
    }
    expect(errors).toEqual([]);
  });
}
