import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
async function panel(page: Page, name: 'Chọn lớp' | 'Xem lịch') {
  const tab = page.getByRole('tab', { name: new RegExp(name) });
  if (await tab.isVisible()) await tab.click();
}
test('dark LT/TH cards and exact parent groups preserve drafts but block invalid attestation', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử nhóm lớp');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`groups-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: 'Nhập tệp UIT', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByLabel('Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)')
    .setInputFiles(
      fileURLToPath(
        new URL(
          '../../contracts/fixtures/section-groups.sample.xlsx',
          import.meta.url,
        ),
      ),
    );
  await dialog.getByLabel('Tôi đã xem quy ước').check();
  await dialog
    .getByRole('button', { name: 'Đọc tệp Excel', exact: true })
    .click();
  await expect(dialog).toBeHidden();
  await page.getByLabel('Tên kế hoạch').fill('Phương án nhóm lớp');
  await page.getByLabel('Tìm môn hoặc lớp').fill('PAIR001');
  const choose = (code: string) =>
    page.getByRole('checkbox', { name: `Chọn lớp ${code}`, exact: true });
  const lectureRow = page
    .locator('.planner-section')
    .filter({ has: choose('PAIR001.R11') });
  await expect(lectureRow.locator('strong')).toHaveText('PAIR001.R11 (3 tín)');
  await expect(lectureRow.locator('.planner-format')).toHaveText('LT');
  await expect(lectureRow.locator('.planner-section-info')).toContainText(
    'Thứ 3 · 07:30–09:45 · B4.10',
  );
  await expect(lectureRow.locator('.planner-section-lecturer')).toHaveText(
    'Synthetic lecturer',
  );
  const practiceRow = page
    .locator('.planner-section')
    .filter({ has: choose('PAIR001.R11.1') });
  await expect(practiceRow.locator('strong')).toHaveText(
    'PAIR001.R11.1 (1 tín)',
  );
  await expect(practiceRow.locator('.planner-format')).toHaveText([
    'TH',
    'HT1',
  ]);
  await expect(
    page.locator('.planner-section').filter({ has: choose('PAIR001.R11.2') }),
  ).toContainText('Chưa có lịch cố định');
  await expect(page.locator('.planner-section details')).toHaveCount(0);
  await expect(page.getByText('Chi tiết lớp', { exact: true })).toHaveCount(0);
  await expect(lectureRow).not.toContainText('TKB LT');
  await choose('PAIR001.R11').check();
  await expect(lectureRow).toHaveClass(/selected/);
  await panel(page, 'Xem lịch');
  await expect(page.locator('.planner-feedback')).toContainText(
    'Vui lòng chọn một lớp thực hành thuộc nhóm PAIR001.R11',
  );
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(
    page.getByText('Đã lưu phương án', { exact: true }),
  ).toBeVisible();
  await panel(page, 'Chọn lớp');
  await choose('PAIR001.R12.1').check();
  await panel(page, 'Xem lịch');
  await expect(page.locator('.planner-feedback')).toContainText(
    'Lớp thực hành PAIR001.R12.1 không thuộc nhóm lý thuyết PAIR001.R11.',
  );
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  for (const checkbox of await dialog.getByRole('checkbox').all())
    if (await checkbox.isEnabled()) await checkbox.check();
  await expect(
    dialog.getByRole('button', {
      name: 'Xác nhận lớp đã đăng ký',
      exact: true,
    }),
  ).toBeDisabled();
  await expect(dialog).toContainText('không thuộc nhóm lý thuyết');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  const bypass = await page.evaluate(async () => {
    const session = (await (await fetch('/api/v1/auth/session')).json()) as {
      csrfToken: string;
    };
    const plans = (await (
      await fetch('/api/v1/registration-plans')
    ).json()) as { id: string }[];
    const response = await fetch(
      `/api/v1/registration-plans/${plans[0]!.id}/registered-sections`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': session.csrfToken,
        },
        body: JSON.stringify({
          codes: ['PAIR001.R11', 'PAIR001.R12.1'],
          attested: true,
        }),
      },
    );
    return response.status;
  });
  expect(bypass).toBe(422);
  await panel(page, 'Chọn lớp');
  await choose('PAIR001.R12').check();
  await expect(choose('PAIR001.R12.1')).toBeChecked();
  await expect(choose('PAIR001.R11')).not.toBeChecked();
  page.once('dialog', (d) => d.accept());
  await choose('PAIR001.R11').check();
  await expect(choose('PAIR001.R12.1')).not.toBeChecked();
  await choose('PAIR001.R110.1').check();
  await panel(page, 'Xem lịch');
  await expect(page.locator('.planner-feedback')).toContainText(
    'PAIR001.R110.1 không thuộc nhóm lý thuyết PAIR001.R11',
  );
  await panel(page, 'Chọn lớp');
  await choose('PAIR001.R11.1').check();
  await expect(choose('PAIR001.R110.1')).not.toBeChecked();
  await choose('PAIR001.R11.2').check();
  await expect(choose('PAIR001.R11.1')).not.toBeChecked();
  await panel(page, 'Xem lịch');
  await expect(page.locator('.semester-unscheduled')).toContainText('HT2');
  await panel(page, 'Chọn lớp');
  await choose('PAIR001.R11.1').check();
  await expect(choose('PAIR001.R11.2')).not.toBeChecked();
  await panel(page, 'Xem lịch');
  const lecture = page.locator(
    '.semester-block.semester-lecture[data-section="PAIR001.R11"]',
  );
  const practice = page.locator(
    '.semester-block.semester-practice[data-section="PAIR001.R11.1"]',
  );
  await expect(lecture).toHaveCSS('background-color', 'rgb(16, 41, 75)');
  await expect(practice).toHaveCSS('background-color', 'rgb(63, 37, 92)');
  await expect(practice).toContainText('HT1');
  await expect(practice).toContainText('Tiết 1–5');
  await expect(practice.locator('xpath=ancestor::td')).toHaveAttribute(
    'rowspan',
    '5',
  );
  await expect(lecture.locator('.semester-course-name')).toHaveCSS(
    'text-align',
    'center',
  );
  await expect(
    page.getByRole('button', { name: 'Đề cương', exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('.planner-feedback')).not.toContainText(
    'Phương án chưa đủ điều kiện LT/TH',
  );
  await page.screenshot({
    path: testInfo.outputPath('section-cards.png'),
    fullPage: true,
  });
  await practice.click();
  await expect(dialog).toContainText('Synthetic lecturer');
  await expect(dialog).toContainText('ngày học thực tế');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page
    .getByRole('button', { name: 'Lưu phương án', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã lưu phương án',
  );
  await page.reload();
  await page.getByRole('button', { name: /Phương án đã lưu/ }).click();
  await page
    .getByRole('button', {
      name: 'Mở phương án Phương án nhóm lớp',
      exact: true,
    })
    .click();
  await expect(page.locator('.planner-summary')).toContainText('Đã chọn 2 lớp');
  await expect(dialog).toBeHidden();
  await page
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  for (const checkbox of await dialog.getByRole('checkbox').all())
    if (await checkbox.isEnabled()) await checkbox.check();
  await dialog
    .getByRole('button', { name: 'Xác nhận lớp đã đăng ký', exact: true })
    .click();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã tự xác nhận 2 lớp',
  );
  const events = await page.evaluate(
    async () =>
      (await (
        await fetch('/api/v1/events?from=2026-09-01&to=2026-10-31')
      ).json()) as { items: unknown[] },
  );
  expect(events.items).toHaveLength(10);
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
