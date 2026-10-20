import { test, expect } from '@playwright/test';
import ExcelJS from 'exceljs';
import { randomBytes } from 'node:crypto';

test('grouped confirmation handles bulk/partial/invalid selections with a fixed footer and persisted responsive sidebar', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /hydration|did not match/i.test(message.text())
    )
      errors.push(message.text());
  });
  const response = await page.request.post('/api/v1/auth/register', {
    data: {
      displayName: 'Kiểm thử xác nhận nhóm',
      email: `bulk-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    },
  });
  expect(response.status()).toBe(201);
  const session = (await response.json()) as { csrfToken: string };
  const headers = { 'X-CSRF-Token': session.csrfToken };
  const book = new ExcelJS.Workbook();
  const lt = book.addWorksheet('TKB LT'),
    th = book.addWorksheet('TKB TH');
  const columns = [
    'MAMH',
    'MALOP',
    'TENMH',
    'HTGD',
    'THU',
    'TIET',
    'CACHTUAN',
    'PHONGHOC',
    'NBD',
    'NKT',
    'MA LOP LT',
    'TENGV',
    'SOTC',
    'HOCKY',
    'NAMHOC',
  ];
  lt.addRow(columns);
  th.addRow(columns);
  const codes: string[] = [];
  for (let i = 0; i < 12; i++) {
    const code = `BULK${String(i + 1).padStart(3, '0')}`,
      parent = `${code}.R11`;
    const date = new Date('2026-09-07T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + i * 7);
    const start = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 5);
    const end = date.toISOString().slice(0, 10);
    lt.addRow([
      code,
      parent,
      `Học phần mô phỏng ${i + 1}`,
      'LT',
      2,
      '123',
      1,
      'A1',
      start,
      end,
      '',
      'Giảng viên kiểm thử',
      3,
      1,
      2026,
    ]);
    codes.push(parent);
    if (i !== 10) {
      th.addRow([
        code,
        `${parent}.1`,
        `Học phần mô phỏng ${i + 1}`,
        'HT1',
        4,
        '123',
        1,
        'LAB',
        start,
        end,
        parent,
        'Giảng viên kiểm thử',
        1,
        1,
        2026,
      ]);
      if (i !== 11) codes.push(`${parent}.1`); // Last group deliberately lacks its required practice in this draft.
    }
  }
  const upload = await page.request.post('/api/v1/timetable-imports', {
    headers,
    multipart: {
      file: {
        name: 'synthetic-bulk-confirmation.xlsx',
        mimeType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer: Buffer.from(await book.xlsx.writeBuffer()),
      },
      confirmedConventions: 'true',
    },
  });
  expect(upload.status()).toBe(201);
  const imported = (await upload.json()) as { id: string };
  const saved = await page.request.post('/api/v1/registration-plans/imported', {
    headers,
    data: { title: 'Phương án xác nhận nhóm', importId: imported.id, codes },
  });
  expect(saved.status()).toBe(201);
  const plan = (await saved.json()) as { id: string };
  await page.goto('/registration-plans');
  await page.getByRole('button', { name: /Phương án đã lưu \(1\)/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('button', {
      name: 'Mở phương án Phương án xác nhận nhóm',
      exact: true,
    })
    .click();
  const opener = page.getByRole('button', {
    name: 'Xác nhận lớp đã đăng ký',
    exact: true,
  });
  await expect(opener).toHaveCSS('background-color', 'rgb(16, 72, 200)');
  await expect(
    page.getByRole('button', { name: 'Mã lớp & Script ĐKHP', exact: true }),
  ).toHaveCSS('background-color', 'rgb(234, 242, 255)');
  if ((page.viewportSize()?.width ?? 0) > 960) {
    const before = await page.locator('.planner-calendar').boundingBox();
    await page
      .getByRole('button', { name: 'Thu gọn thanh điều hướng', exact: true })
      .click();
    await expect(page.locator('.desktop-sidebar')).toHaveCSS('width', '72px');
    const after = await page.locator('.planner-calendar').boundingBox();
    expect(after!.width).toBeGreaterThan(before!.width + 60);
    const calendarLink = page
      .locator('.desktop-sidebar')
      .getByRole('link', { name: 'Lịch của tôi', exact: true });
    await calendarLink.focus();
    await expect(page.getByRole('tooltip')).toHaveText('Lịch của tôi');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tooltip')).toBeHidden();
    await calendarLink.click();
    await expect(page).toHaveURL(/calendar/);
    await page
      .locator('.desktop-sidebar')
      .getByRole('link', { name: 'Đăng ký học phần', exact: true })
      .click();
    await expect(page).toHaveURL(/registration-plans/);
    await page.addInitScript(() => {
      const widths: number[] = [];
      (window as unknown as { sidebarWidths: number[] }).sidebarWidths = widths;
      let frames = 0;
      function sample() {
        const sidebar = document.querySelector('.desktop-sidebar');
        if (sidebar) widths.push(sidebar.getBoundingClientRect().width);
        if (++frames < 30) requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await page.reload();
    await expect(page.locator('.desktop-sidebar')).toHaveCSS('width', '72px');
    const restoredWidths = await page.evaluate(() =>
      (window as unknown as { sidebarWidths: number[] }).sidebarWidths.filter(
        Boolean,
      ),
    );
    expect(restoredWidths.length).toBeGreaterThan(0);
    expect(restoredWidths.every((width) => width === 72)).toBe(true);
    await expect(
      page.getByRole('button', {
        name: 'Mở rộng thanh điều hướng',
        exact: true,
      }),
    ).toHaveAttribute('aria-expanded', 'false');
    await page
      .getByRole('button', { name: 'Mở rộng thanh điều hướng', exact: true })
      .click();
    await expect(page.locator('.desktop-sidebar')).toHaveCSS('width', '240px');
    await page
      .getByRole('button', { name: 'Thu gọn thanh điều hướng', exact: true })
      .click();
  } else {
    await page
      .getByRole('button', { name: 'Mở điều hướng', exact: true })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Điều hướng MyUIT' }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('dialog')
        .getByRole('link', { name: 'Đăng ký học phần', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Mở điều hướng', exact: true }),
    ).toBeFocused();
    await expect(page.locator('.main-column')).toHaveCSS('margin-left', '0px');
  }
  // Reopen the saved snapshot: a restored browser draft intentionally stays dirty.
  {
    await page.getByRole('button', { name: /Phương án đã lưu \(1\)/ }).click();
    await dialog
      .getByRole('button', {
        name: 'Mở phương án Phương án xác nhận nhóm',
        exact: true,
      })
      .click();
  }
  await opener.click();
  const master = dialog.getByRole('checkbox', {
    name: 'Chọn tất cả',
    exact: true,
  });
  const submit = dialog.getByRole('button', {
    name: 'Xác nhận lớp đã đăng ký',
    exact: true,
  });
  await expect(submit).toBeDisabled();
  await expect(dialog.getByRole('status')).toContainText(
    'Đã chọn 0/11 nhóm lớp',
  );
  const invalid = dialog.getByRole('checkbox', {
    name: 'Chọn nhóm BULK012.R11',
    exact: true,
  });
  await expect(invalid).toBeDisabled();
  await expect(dialog).toContainText(
    'Vui lòng chọn một lớp thực hành thuộc nhóm BULK012.R11',
  );
  await master.check();
  await expect(master).toBeChecked();
  await expect(dialog.getByRole('status')).toContainText(
    'Đã chọn 11/11 nhóm lớp · 21 lớp mới',
  );
  const stored = (await (
    await page.request.get('/api/v1/registration-plans')
  ).json()) as { id: string; registeredCodes: string[] }[];
  expect(stored.find((p) => p.id === plan.id)?.registeredCodes).toEqual([]);
  await dialog.screenshot({
    path: testInfo.outputPath('grouped-confirmation-top.png'),
  });
  await master.uncheck();
  await expect(submit).toBeDisabled();
  const pair = dialog.getByRole('checkbox', {
    name: 'Chọn nhóm BULK001.R11, BULK001.R11.1',
    exact: true,
  });
  await pair.focus();
  await page.keyboard.press('Space');
  await expect(master).toBeChecked({ indeterminate: true });
  await expect(dialog.getByRole('status')).toContainText(
    'Đã chọn 1/11 nhóm lớp · 2 lớp mới',
  );
  await pair.uncheck();
  await dialog
    .getByRole('checkbox', { name: 'Chọn nhóm BULK011.R11', exact: true })
    .check();
  const footerBefore = await dialog
    .locator('.dialog-fixed-footer')
    .boundingBox();
  await dialog
    .locator('.dialog-scroll-body')
    .evaluate((el) => (el.scrollTop = el.scrollHeight));
  const footerAfter = await dialog
    .locator('.dialog-fixed-footer')
    .boundingBox();
  expect(Math.abs(footerBefore!.y - footerAfter!.y)).toBeLessThan(1);
  expect(footerAfter!.y + footerAfter!.height).toBeLessThan(
    (page.viewportSize()?.height ?? 720) + 1,
  );
  await expect(master).toBeInViewport();
  await expect(submit).toBeInViewport();
  await dialog.screenshot({
    path: testInfo.outputPath('grouped-confirmation.png'),
  });
  await page.route(
    '**/api/v1/registration-plans/*/registered-sections',
    (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: { message: 'Synthetic retry' } }),
      }),
    { times: 1 },
  );
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText(
    'Máy chủ tạm thời chưa sẵn sàng',
  );
  await expect(dialog.getByRole('status')).toContainText(
    'Đã chọn 1/11 nhóm lớp · 1 lớp mới',
  );
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã tự xác nhận 1 lớp',
  );
  await opener.click();
  await expect(
    dialog.getByRole('checkbox', {
      name: 'Chọn nhóm BULK011.R11',
      exact: true,
    }),
  ).toBeChecked();
  await expect(
    dialog.getByRole('checkbox', {
      name: 'Chọn nhóm BULK011.R11',
      exact: true,
    }),
  ).toBeDisabled();
  await master.check();
  await expect(dialog.getByRole('status')).toContainText(
    'Đã chọn 10/10 nhóm lớp · 20 lớp mới',
  );
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.planner-summary')).toContainText(
    'Đã tự xác nhận 21 lớp',
  );
  await opener.click();
  await expect(master).toBeDisabled();
  await expect(submit).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.scrollTo(0, 0);
  });
  await expect(page.locator('.toast')).toHaveCSS('opacity', '0');
  await page.screenshot({
    path: testInfo.outputPath('sidebar-planner.png'),
    fullPage: false,
  });
});
