import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('manual completion requires confirmation, preserves history and dates, disables reminders and explicitly reopens', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/register');
  await page.screenshot({
    path: testInfo.outputPath('theme-auth.png'),
    fullPage: true,
  });
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử mục tiêu');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`complete-ui-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/goals');
  await page.getByRole('button', { name: 'Tạo mục tiêu', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const today = await dialog.getByLabel('Ngày bắt đầu').inputValue();
  const shift = (days: number) =>
    new Date(Date.parse(today + 'T12:00:00Z') + days * 86400000)
      .toISOString()
      .slice(0, 10);
  await dialog.getByLabel('Tên mục tiêu').fill('Hoàn thành trước hạn');
  await dialog.getByLabel('Ngày bắt đầu').fill(shift(-3));
  await dialog.getByLabel('Ngày kết thúc').fill(shift(30));
  await dialog.getByLabel('Nhắc học trong ứng dụng').check();
  await dialog
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  const card = page.locator('.goal-card');
  await card
    .getByRole('button', {
      name: 'Lịch học của Hoàn thành trước hạn',
      exact: true,
    })
    .click();
  await page.locator('.calendar-day.missed').last().click();
  await dialog.getByRole('button', { name: 'Điểm danh', exact: true }).click();
  await dialog
    .getByLabel('Ghi chú')
    .fill('Giữ nhật ký và tự đánh giá khi hoàn thành.');
  await dialog.getByRole('button', { name: '8', exact: true }).click();
  await dialog.getByRole('button', { name: 'Lưu ghi chú' }).click();
  const goalHref = await card.getByRole('link').getAttribute('href');
  expect(goalHref).toBeTruthy();
  await page.goto('/');
  await expect(page.locator('.reminder-note')).toContainText('1 mục tiêu');
  await page.screenshot({
    path: testInfo.outputPath('theme-dashboard.png'),
    fullPage: true,
  });
  await page.goto(goalHref!);
  let completions = 0;
  page.on('request', (request) => {
    if (
      request.method() === 'PATCH' &&
      request.url().endsWith(goalHref!) &&
      request.postDataJSON()?.status === 'completed'
    )
      completions++;
  });
  const complete = card.getByRole('button', {
    name: 'Hoàn thành mục tiêu',
    exact: true,
  });
  await complete.click();
  await expect(dialog).toHaveAccessibleName('Hoàn thành mục tiêu?');
  await expect(dialog).toContainText(
    'Bạn xác nhận đã hoàn thành mục tiêu này? Ghi chú và lịch sử học tập của bạn sẽ được giữ lại.',
  );
  expect(
    await dialog.evaluate((element) =>
      element.contains(document.activeElement),
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('completion-confirm.png'),
    fullPage: true,
  });
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
  await expect(complete).toBeFocused();
  expect(completions).toBe(0);
  await complete.click();
  await dialog
    .getByRole('button', { name: 'Xác nhận hoàn thành', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await expect(card).toContainText('Đã hoàn thành');
  await expect(card.locator('.goal-stats')).not.toContainText('Còn lại');
  await expect(card.locator('time')).toBeVisible();
  await expect(
    card.getByRole('button', { name: 'Điểm danh hôm nay', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('.journal-history')).toContainText(
    'Giữ nhật ký và tự đánh giá khi hoàn thành.',
  );
  async function readGoal() {
    return page.evaluate(
      async (url) =>
        (await (await fetch('/api/v1' + url)).json()) as {
          completedAt: string | null;
          endDate: string;
          reminder: boolean;
          status: string;
          entries: {
            date: string;
            checkedIn: boolean;
            note: string;
            rating: number | null;
          }[];
        },
      goalHref!,
    );
  }
  const done = await readGoal();
  expect(done.status).toBe('completed');
  expect(done.completedAt).toBeTruthy();
  expect(done.endDate).toBe(shift(30));
  expect(done.reminder).toBe(false);
  expect(done.entries).toEqual([
    {
      date: shift(-1),
      checkedIn: true,
      note: 'Giữ nhật ký và tự đánh giá khi hoàn thành.',
      rating: 8,
    },
  ]);
  await page.reload();
  expect((await readGoal()).completedAt).toBe(done.completedAt);
  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  await expect(dialog.getByLabel('Trạng thái')).toHaveValue('completed');
  await expect(
    dialog.getByLabel('Trạng thái').locator('option[value="active"]'),
  ).toHaveCount(0);
  await expect(
    dialog.getByLabel('Trạng thái').locator('option[value="archived"]'),
  ).toHaveCount(1);
  await expect(dialog.getByLabel('Nhắc học trong ứng dụng')).toBeDisabled();
  await dialog
    .getByRole('button', { name: 'Lưu thay đổi', exact: true })
    .click();
  expect((await readGoal()).completedAt).toBe(done.completedAt);
  await page.screenshot({
    path: testInfo.outputPath('goal-completed.png'),
    fullPage: true,
  });
  await page.locator('.journal-history-entry').click();
  await expect(dialog.getByLabel('Ghi chú')).toHaveValue(
    'Giữ nhật ký và tự đánh giá khi hoàn thành.',
  );
  await expect(dialog.getByLabel('Ghi chú')).toBeDisabled();
  await expect(
    dialog.getByRole('button', { name: '8', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await card
    .getByRole('button', {
      name: 'Lịch học của Hoàn thành trước hạn',
      exact: true,
    })
    .click();
  await expect(page.locator('.calendar-day.studied')).toBeEnabled();
  await page.locator('.calendar-day.studied').click();
  await expect(
    dialog.getByRole('button', { name: 'Bỏ điểm danh', exact: true }),
  ).toBeDisabled();
  await page.keyboard.press('Escape');
  await card
    .getByRole('button', { name: 'Mở lại mục tiêu', exact: true })
    .click();
  await expect(dialog).toHaveAccessibleName('Mở lại mục tiêu?');
  await dialog
    .getByRole('button', { name: 'Xác nhận mở lại', exact: true })
    .click();
  await expect(
    card.getByRole('button', { name: 'Điểm danh hôm nay', exact: true }),
  ).toBeEnabled();
  const reopened = await readGoal();
  expect(reopened.completedAt).toBeNull();
  expect(reopened.reminder).toBe(false);
  expect(reopened.entries).toEqual(done.entries);
  await page.goto('/');
  await expect(page.locator('.reminder-note')).toHaveCount(0);
  await page.goto('/goals');
  await page.getByRole('button', { name: 'Tạo mục tiêu', exact: true }).click();
  await dialog.getByLabel('Tên mục tiêu').fill('Mục tiêu đã qua hạn');
  await dialog.getByLabel('Ngày bắt đầu').fill(shift(-10));
  await dialog.getByLabel('Ngày kết thúc').fill(shift(-2));
  await dialog
    .getByRole('button', { name: 'Tạo mục tiêu', exact: true })
    .click();
  const late = page.locator('.goal-card').filter({
    has: page.getByRole('heading', {
      name: 'Mục tiêu đã qua hạn',
      exact: true,
    }),
  });
  await expect(late).toContainText('Đang học');
  await late
    .getByRole('button', { name: 'Hoàn thành mục tiêu', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Xác nhận hoàn thành', exact: true })
    .click();
  await page.getByRole('button', { name: /^Đã hoàn thành/ }).click();
  await expect(late).toContainText('Đã hoàn thành');
  await expect(late.locator('time')).toBeVisible();
  await page.getByRole('button', { name: /^Đang học/ }).click();
  await page.screenshot({
    path: testInfo.outputPath('theme-goals.png'),
    fullPage: true,
  });
  for (const route of [
    'calendar',
    'registration-plans',
    'academic',
    'settings',
  ]) {
    await page.goto('/' + route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(`theme-${route}.png`),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  }
  expect(errors).toEqual([]);
});
