import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('v1 semester simulation, saved switches, private exports and confirmed personal deletion', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const password = randomBytes(24).toString('hex'),
    email = `v1-${randomBytes(10).toString('hex')}@example.com`;
  const r = await page.request.post('/api/v1/auth/register', {
    data: { displayName: 'Synthetic v1 test', email, password },
  });
  expect(r.status()).toBe(201);
  const session = await r.json(),
    headers = { 'X-CSRF-Token': session.csrfToken };
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Kế hoạch hôm nay là gì?',
  );
  await expect(
    page.getByRole('heading', { name: 'Góc nhìn học tập' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Lịch hôm nay' }),
  ).toBeVisible();
  const quote = await page.locator('.daily-quote').textContent();
  await page.reload();
  await expect(page.locator('.daily-quote')).toHaveText(quote!);
  const profile = await (
    await page.request.get('/api/v1/academic/profile')
  ).json();
  const saved = await page.request.put('/api/v1/academic/profile', {
    headers,
    data: {
      universityId: 'uit',
      majorId: 'information-systems',
      admissionYear: 2024,
      trainingModeId: 'regular',
      specializationId: 'is-management',
      programId: '',
      currentSemesterId: '',
      revision: profile.revision,
    },
  });
  expect(saved.status()).toBe(200);
  await page.goto('/academic');
  const planner = page.getByRole('region', {
    name: 'Kế hoạch học kỳ',
    exact: true,
  });
  const first = planner.getByRole('region', {
      name: 'Kỳ 1 – Năm 1',
      exact: true,
    }),
    second = planner.getByRole('region', { name: 'Kỳ 2 – Năm 1', exact: true });
  await first.getByRole('button', { name: 'Thêm môn học' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tìm môn theo mã hoặc tên').fill('IT001');
  await dialog.getByRole('checkbox', { name: /IT001/ }).check();
  await dialog.getByLabel('Tìm môn theo mã hoặc tên').fill('MA003');
  await dialog.getByRole('checkbox', { name: /MA003/ }).check();
  await dialog.getByRole('button', { name: 'Thêm 2 môn đã chọn' }).click();
  for (const code of ['IT001', 'MA003']) {
    await first
      .getByRole('button', { name: 'Chọn loại điểm ' + code, exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('combobox', { name: 'Loại điểm', exact: true })
      .selectOption('actual');
    // Explicitly enter the initial actual grade inside the editor; an empty attempt defaults to projection.
    await page
      .getByRole('dialog')
      .getByLabel('Điểm cuối môn (0–10)', { exact: true })
      .fill(code === 'IT001' ? '4' : '8');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
      .click();
  }
  await first
    .getByRole('spinbutton', { name: 'Điểm thực tế IT001', exact: true })
    .fill('4');
  await first
    .getByRole('spinbutton', { name: 'Điểm thực tế MA003', exact: true })
    .fill('8');
  await expect(
    first.getByRole('spinbutton', { name: 'Điểm dự kiến IT001', exact: true }),
  ).toHaveCount(0);
  await second.getByRole('button', { name: 'Thêm môn học' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tìm môn theo mã hoặc tên').fill('IT001');
  await dialog.getByRole('checkbox', { name: /IT001/ }).check();
  page.once('dialog', (d) => d.accept());
  await dialog.getByRole('button', { name: 'Thêm 1 môn đã chọn' }).click();
  await second
    .getByRole('spinbutton', { name: 'Điểm dự kiến IT001', exact: true })
    .fill('9');
  await first.getByRole('button', { name: 'Thêm môn học' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Nhập môn thủ công' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mã môn', { exact: true }).fill('CUSTOM');
  await dialog
    .getByLabel('Tên môn', { exact: true })
    .fill('Môn tự chọn kiểm thử');
  await dialog
    .getByRole('checkbox', { name: 'Biết tín chỉ lý thuyết / thực hành' })
    .check();
  await dialog.getByLabel('Tín chỉ thực hành', { exact: true }).fill('1');
  await expect(dialog.getByLabel('Tổng tín chỉ')).toHaveValue('4');
  await dialog.getByRole('button', { name: 'Áp dụng vào kế hoạch' }).click();
  await first
    .getByRole('spinbutton', { name: 'Điểm dự kiến CUSTOM', exact: true })
    .fill('8');
  await first.getByRole('button', { name: 'Thêm môn học' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tìm môn theo mã hoặc tên').fill('PE231');
  await dialog.getByRole('checkbox', { name: /PE231/ }).check();
  await dialog.getByRole('button', { name: 'Thêm 1 môn đã chọn' }).click();
  await first
    .getByRole('combobox', { name: 'Kết quả PE231' })
    .selectOption('passed');
  await planner.getByLabel('ĐTBCTL mục tiêu').fill('8');
  await planner
    .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
    .click();
  await expect(
    planner.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
  ).toBeDisabled();
  const stored = await (
    await page.request.get('/api/v1/users/me/workspace')
  ).json();
  expect(stored.plan.attempts).toHaveLength(5);
  expect(stored.calculation.actual.generalAverage).toBe(5.71);
  expect(stored.calculation.actual.cumulativeAverage).toBe(8);
  expect(stored.calculation.projected.earnedCredits).toBe(11);
  await first
    .getByRole('spinbutton', { name: 'Điểm thực tế IT001', exact: true })
    .fill('11');
  await expect(planner.getByRole('alert')).toContainText(
    'Kế hoạch không hợp lệ',
  );
  await expect(
    planner.getByText('Chưa đủ giả định để đánh giá mục tiêu.'),
  ).toBeVisible();
  await expect(
    planner.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
  ).toBeDisabled();
  await first
    .getByRole('spinbutton', { name: 'Điểm thực tế IT001', exact: true })
    .fill('4');
  await planner
    .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
    .click();
  await expect(
    planner.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
  ).toBeDisabled();
  await page.reload();
  await expect(
    first.getByRole('spinbutton', { name: 'Điểm thực tế IT001', exact: true }),
  ).toHaveValue('4');
  const academicScroll = first.getByRole('region', {
    name: 'Bảng Kỳ 1 – Năm 1',
  });
  if ((page.viewportSize()?.width ?? 0) >= 1300) {
    expect(
      await academicScroll.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
  expect(
    (await (await page.request.get('/api/v1/academic/records')).json()).length,
  ).toBe(0);
  expect(
    (
      await (
        await page.request.get('/api/v1/events?from=2026-10-01&to=2026-10-31')
      ).json()
    ).items.length,
  ).toBe(0);
  await page.screenshot({
    path: testInfo.outputPath('semester-plan.png'),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const options = await (
    await page.request.get('/api/v1/academic/options')
  ).json();
  const createdGoal = await page.request.post('/api/v1/goals', {
    headers,
    data: {
      title: 'Mục tiêu kiểm thử xuất nhật ký',
      startDate: options.today,
      endDate: options.today,
      reminder: true,
      description: 'Lộ trình do người dùng ghi',
    },
  });
  expect(createdGoal.status()).toBe(201);
  const goal = await createdGoal.json();
  expect(
    (
      await page.request.patch(
        `/api/v1/goals/${goal.id}/journal/${options.today}`,
        {
          headers,
          data: {
            note: 'Ghi chú thật trong tài khoản kiểm thử, không có điểm danh',
            rating: 7,
          },
        },
      )
    ).status(),
  ).toBe(200);
  await page.goto('/');
  await expect(
    page.getByText('1 mục tiêu đang chờ bạn điểm danh hôm nay.'),
  ).toBeVisible();
  await page.goto('/settings');
  const toggle = page.getByRole('switch', { name: /Nhắc check-in mục tiêu/ });
  await expect(toggle).toBeChecked();
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).not.toBeChecked();
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await page.goto('/');
  await expect(
    page.getByText('1 mục tiêu đang chờ bạn điểm danh hôm nay.'),
  ).toHaveCount(0);
  await page.goto('/settings');
  await page.getByRole('switch', { name: /Giảm hiệu ứng chuyển động/ }).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-reduced-motion',
    'true',
  );
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute(
    'data-reduced-motion',
    'true',
  );
  await page.getByLabel('Tên hiển thị').fill('Tên mới giữ hồ sơ');
  await page.getByRole('button', { name: 'Lưu tên hiển thị' }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu cài đặt.');
  expect(
    (await (await page.request.get('/api/v1/academic/profile')).json())
      .selection.majorId,
  ).toBe('information-systems');
  const goalReport = await (
    await page.request.get(
      '/api/v1/users/me/export?scope=goals&format=md&private=true',
    )
  ).text();
  expect(goalReport).toContain(
    'Ghi chú thật trong tài khoản kiểm thử, không có điểm danh',
  );
  expect(goalReport).not.toContain(email);
  const downloadPromise = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Xuất bảng điểm và phân tích', exact: true })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('myuit-academic.md');
  const privateReport = await (
    await page.request.get(
      '/api/v1/users/me/export?scope=academic&format=md&private=true',
    )
  ).text();
  expect(privateReport).not.toContain(email);
  expect(privateReport).toContain('CUSTOM');
  const all = await (await page.request.get('/api/v1/users/me/export')).json();
  expect(all.account.email).toBe(email);
  expect(all).not.toHaveProperty('passwordHash');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath('settings.png'),
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Xóa toàn bộ dữ liệu cá nhân', exact: true })
    .click();
  dialog = page.getByRole('dialog');
  await expect(
    dialog.getByRole('button', { name: 'Xác nhận xóa dữ liệu', exact: true }),
  ).toBeDisabled();
  await dialog.getByRole('button', { name: 'Hủy', exact: true }).click();
  expect(
    (await (await page.request.get('/api/v1/users/me/workspace')).json()).plan
      .attempts,
  ).toHaveLength(5);
  await page
    .getByRole('button', { name: 'Xóa toàn bộ dữ liệu cá nhân', exact: true })
    .click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nhập XÓA DỮ LIỆU').fill('XÓA DỮ LIỆU');
  await dialog.getByLabel('Mật khẩu xác nhận').fill(password);
  await dialog
    .getByRole('button', { name: 'Xác nhận xóa dữ liệu', exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  expect(
    (await (await page.request.get('/api/v1/users/me/workspace')).json()).plan
      .attempts,
  ).toHaveLength(0);
  expect((await page.request.get('/api/v1/auth/session')).status()).toBe(200);
  expect(errors).toEqual([]);
});
