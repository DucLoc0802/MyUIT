import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const file = fileURLToPath(
  new URL(
    '../../contracts/fixtures/registration-planner.sample.xlsx',
    import.meta.url,
  ),
);
async function showCalendar(page: Page) {
  if (await page.getByRole('tab', { name: /Xem lịch/ }).isVisible())
    await page.getByRole('tab', { name: /Xem lịch/ }).click();
}
async function showSelection(page: Page) {
  if (await page.getByRole('tab', { name: /Chọn lớp/ }).isVisible())
    await page.getByRole('tab', { name: /Chọn lớp/ }).click();
}
test('live planner immediately previews a draft, replaces alternatives, retains filters, saves independently and confirms only registered classes', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử workspace');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`planner-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal
    .getByLabel('Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)')
    .setInputFiles(file);
  await modal.getByLabel('Tôi đã xem quy ước').check();
  await expect(modal).toBeHidden();
  await page.getByLabel('Tên kế hoạch').fill('Phương án kiểm thử');
  await page.getByLabel('Tìm môn hoặc lớp').fill('SYN001');
  const theory = page.getByRole('checkbox', {
    name: 'Chọn lớp SYN001.R11',
    exact: true,
  });
  await expect(theory).toBeEnabled();
  // Delay authoritative read responses: the immediate blocks still come from real server-generated cache data.
  let rejectChecks = false;
  await page.route('**/timetable-imports/*/preview', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    if (rejectChecks) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: '{}',
      });
      return;
    }
    await route.continue();
  });
  await theory.check();
  await showCalendar(page);
  await expect(
    page.locator('.planner-calendar .semester-block').first(),
  ).toBeVisible({ timeout: 600 });
  await expect(page.getByRole('button', { name: /Xem trước/ })).toHaveCount(0);
  await showSelection(page);
  await theory.uncheck();
  await showCalendar(page);
  await expect(page.locator('.planner-calendar .semester-block')).toHaveCount(
    0,
  );
  await showSelection(page);
  await theory.check();
  await page
    .getByRole('checkbox', { name: 'Chọn lớp SYN001.R11.1', exact: true })
    .check();
  page.once('dialog', (d) => d.accept());
  await page
    .getByRole('checkbox', { name: 'Chọn lớp SYN001.R12', exact: true })
    .check();
  await expect(theory).not.toBeChecked();
  await expect(
    page.getByRole('checkbox', { name: 'Chọn lớp SYN001.R11.1', exact: true }),
  ).not.toBeChecked();
  await theory.check();
  await page
    .getByRole('checkbox', { name: 'Chọn lớp SYN001.R11.1', exact: true })
    .check();
  await expect(page.locator('.planner-summary')).toContainText(
    'chưa xác minh tổng môn LT/TH',
  );
  await expect(page.locator('.planner-credit-stat dd')).toContainText(
    'tín chỉ theo lớp',
  );
  await page.getByLabel('Tìm môn hoặc lớp').fill('SYN004');
  await page
    .getByRole('checkbox', { name: 'Chọn lớp SYN004.R11', exact: true })
    .check();
  await showCalendar(page);
  await expect(
    page.locator('.planner-calendar .semester-block.conflicting').first(),
  ).toBeVisible();
  await expect(page.locator('.planner-feedback')).toContainText('xung đột', {
    timeout: 15000,
  });
  await showSelection(page);
  await page
    .getByRole('checkbox', { name: 'Chọn lớp SYN004.R11', exact: true })
    .uncheck();
  await page.getByLabel('Tìm môn hoặc lớp').fill('SYN002');
  await page
    .getByRole('checkbox', { name: 'Chọn lớp SYN002.R11.1', exact: true })
    .check();
  await page.getByLabel('Lọc lớp').selectOption('HT2');
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 3 lớp');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(
    page.getByText('Đã lưu phương án', { exact: true }),
  ).toBeVisible();
  await page.getByLabel('Tên kế hoạch').fill('Phương án kiểm thử bản nháp');
  rejectChecks = true;
  await page.reload();
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 3 lớp');
  await expect(page.getByLabel('Tên kế hoạch')).toHaveValue(
    'Phương án kiểm thử bản nháp',
  );
  const before = await page.evaluate(
    async () =>
      (await (
        await fetch('/api/v1/events?from=2026-09-07&to=2026-12-26')
      ).json()) as { items: unknown[] },
  );
  expect(before.items).toHaveLength(0);
  await showCalendar(page);
  await expect(page.locator('.planner-feedback')).toContainText(
    'Máy chủ tạm thời chưa sẵn sàng',
  );
  await expect(
    page.locator('.planner-calendar .semester-block').first(),
  ).toBeVisible();
  rejectChecks = false;
  await page
    .getByRole('button', { name: 'Thử kiểm tra lại', exact: true })
    .click();
  await expect(page.locator('.planner-feedback')).toContainText(
    'chưa kiểm tra trùng đầy đủ',
  );
  await page.getByLabel('Tên kế hoạch').fill('Phương án kiểm thử');
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(
    page.getByText('Đã lưu phương án', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Phương án đã lưu/ }).click();
  await page
    .getByRole('button', {
      name: 'Mở phương án Phương án kiểm thử',
      exact: true,
    })
    .click();
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 3 lớp');
  await expect(page.locator('.planner-summary')).toContainText(
    'Chưa xác nhận đăng ký',
  );
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(
    page.getByRole('dialog').getByRole('button', {
      name: 'Xác nhận lớp đã đăng ký',
      exact: true,
    }),
  ).toBeDisabled();
  await page
    .getByRole('dialog')
    .getByRole('checkbox', { name: /^Chọn nhóm SYN001/ })
    .check();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã tự xác nhận 2 lớp',
  );
  const after = await page.evaluate(
    async () =>
      (await (
        await fetch('/api/v1/events?from=2026-09-07&to=2026-12-26')
      ).json()) as { items: { title: string }[] },
  );
  expect(after.items).toHaveLength(13);
  expect(after.items.every((e) => e.title.startsWith('SYN001.R11'))).toBe(true);
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test('semester periods preserve disjoint weeks, multiple meetings, Sunday and HT2 without false conflicts', async ({
  page,
}) => {
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử học kỳ');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`semester-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
  const modal = page.getByRole('dialog');
  await modal
    .getByLabel('Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)')
    .setInputFiles(
      fileURLToPath(
        new URL(
          '../../contracts/fixtures/semester-timetable.sample.xlsx',
          import.meta.url,
        ),
      ),
    );
  await modal.getByLabel('Tôi đã xem quy ước').check();
  await expect(modal).toBeHidden();
  async function choose(code: string, checked = true) {
    await showSelection(page);
    await page.getByLabel('Tìm môn hoặc lớp').fill(code);
    await page
      .getByRole('checkbox', { name: `Chọn lớp ${code}.R11`, exact: true })
      .setChecked(checked);
  }
  await showSelection(page);
  await page.getByLabel('Tìm môn hoặc lớp').fill('SEM006');
  const multipleMeetings = page.locator('.planner-section').filter({
    has: page.getByRole('checkbox', {
      name: 'Chọn lớp SEM006.R11',
      exact: true,
    }),
  });
  await expect(multipleMeetings).toContainText('Thứ 3 · 09:55–11:25 · A1');
  await expect(multipleMeetings).toContainText('Thứ 5 · 13:00–14:30 · A1');
  await expect(
    multipleMeetings.locator('.planner-section-info > span'),
  ).toHaveCount(3);
  await page.getByLabel('Tìm môn hoặc lớp').fill('SEM001');
  await expect(page.locator('.planner-section')).toContainText('Cách tuần');
  await page.getByLabel('Tìm môn hoặc lớp').fill('SEM005');
  await expect(page.locator('.planner-section')).toContainText(
    'Chủ nhật · 07:30–09:45 · A1',
  );
  for (const code of [
    'SEM001',
    'SEM002',
    'SEM003',
    'SEM005',
    'SEM006',
    'SEM007',
  ])
    await choose(code);
  await showCalendar(page);
  const grid = page.locator('.semester-table');
  await expect(grid.locator('thead th')).toHaveText([
    'Tiết',
    'Thứ 2',
    'Thứ 3',
    'Thứ 4',
    'Thứ 5',
    'Thứ 6',
    'Thứ 7',
  ]);
  await expect(grid.locator('tbody tr')).toHaveCount(10);
  await expect(
    grid.locator('tbody th .academic-period-label strong'),
  ).toHaveText(Array.from({ length: 10 }, (_, i) => `Tiết ${i + 1}`));
  await expect(page.getByLabel('Tuần xem lịch')).toHaveCount(0);
  await expect(page.locator('.planner-calendar .time-grid')).toHaveCount(0);
  await expect(page.locator('.semester-block.conflicting')).toHaveCount(0);
  await expect(page.locator('.planner-feedback')).toContainText(
    'Không phát hiện trùng giờ',
  );
  const monday = grid.locator('tbody tr').first().locator('td').first();
  await expect(monday).toHaveAttribute('rowspan', '3');
  await expect(monday).toContainText('3 lịch chung khung tiết');
  await monday.getByRole('button', { name: 'Xem tất cả 3 lịch' }).click();
  await expect(modal).toContainText('SEM003.R11');
  await expect(modal).toContainText('02/11/2026');
  await expect(modal).toContainText('07/09/2026');
  await expect(modal).not.toContainText('14/09/2026, 21/09/2026');
  await modal.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(
    page.locator('.semester-block[data-section="SEM006.R11"]'),
  ).toHaveCount(2);
  await expect(page.locator('.semester-unscheduled')).toContainText(
    'SEM007.R11',
  );
  await expect(page.locator('.semester-unscheduled')).toContainText(
    'Lớp chưa có lịch cố định',
  );
  await page
    .locator('.semester-exceptions')
    .getByRole('button', { name: /SEM005/ })
    .click();
  await expect(modal).toContainText('Chủ nhật');
  await expect(modal).toContainText('13/09/2026');
  await modal.getByRole('button', { name: 'Đóng', exact: true }).click();
  await choose('SEM004');
  await showCalendar(page);
  await expect(
    page.locator('.semester-block.conflicting').first(),
  ).toBeVisible();
  await expect(page.locator('.planner-feedback')).toContainText('xung đột');
  await choose('SEM004', false);
  await showCalendar(page);
  await expect(page.locator('.semester-block.conflicting')).toHaveCount(0);
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 6 lớp');
  const actual = await page.evaluate(
    async () =>
      (await (
        await fetch('/api/v1/events?from=2026-09-01&to=2026-12-31')
      ).json()) as { items: unknown[] },
  );
  expect(actual.items).toHaveLength(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
