import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('structured academic profile loads the exact curriculum without creating results, and protects existing grades on changes', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/register');
  await page.getByLabel('Tên hiển thị').fill('Kiểm thử chương trình');
  await page
    .getByLabel('Email', { exact: true })
    .fill(`academic-${randomBytes(8).toString('hex')}@example.com`);
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(randomBytes(24).toString('hex'));
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kế hoạch hôm nay là gì?',
  );
  await page.goto('/academic');
  const profile = page.locator('.academic-profile-section');
  await expect(
    profile.getByRole('combobox', { name: 'Trường', exact: true }),
  ).toHaveValue('uit');
  await expect(
    profile
      .getByRole('combobox', { name: 'Trường', exact: true })
      .locator('option'),
  ).toHaveCount(1);
  await profile
    .getByRole('combobox', { name: 'Ngành học', exact: true })
    .click();
  await page.getByRole('searchbox', { name: 'Tìm ngành học' }).fill('he thong');
  await page
    .getByRole('listbox', { name: 'Các ngành học' })
    .getByRole('option', { name: 'Hệ thống thông tin', exact: true })
    .click();
  await profile
    .getByRole('combobox', { name: 'Năm nhập học', exact: true })
    .selectOption('2024');
  await expect(
    profile.getByRole('combobox', { name: 'Hệ đào tạo', exact: true }),
  ).toHaveValue('regular');
  await expect(
    profile.getByRole('combobox', { name: 'Chuyên ngành', exact: true }),
  ).toBeVisible();
  await profile
    .getByRole('combobox', { name: 'Chuyên ngành', exact: true })
    .selectOption('is-management');
  await expect(profile).toContainText('HTTT quản lý');
  await page.screenshot({
    path: testInfo.outputPath('profile-selectors.png'),
    fullPage: true,
    style: '.skip-link,.toast{visibility:hidden!important}',
  });
  await profile
    .getByRole('button', { name: 'Lưu hồ sơ học tập', exact: true })
    .click();
  await expect(
    profile.getByRole('button', { name: 'Chỉnh sửa hồ sơ' }),
  ).toBeVisible();
  async function inspectCourse(code: string, present: boolean) {
    await page
      .getByRole('region', { name: 'Kỳ 1 – Năm 1', exact: true })
      .getByRole('button', { name: 'Thêm môn học', exact: true })
      .click();
    const picker = page.getByRole('dialog');
    await picker.getByLabel('Tìm môn theo mã hoặc tên').fill(code);
    await expect(
      picker.getByRole('checkbox', { name: new RegExp(code) }),
    ).toHaveCount(present ? 1 : 0);
    await picker.getByRole('button', { name: 'Đóng', exact: true }).click();
  }
  await inspectCourse('IS336', true);
  await inspectCourse('IS344', false);
  await inspectCourse('IS207', true);
  await expect(page.locator('.academic-curriculum, .record-panel')).toHaveCount(
    0,
  );
  const beforeRecords = await (
    await page.request.get('/api/v1/academic/records')
  ).json();
  expect(beforeRecords).toEqual([]);
  await page.goto('/courses/IS207?programId=uit-is-2024-management');
  await expect(page.getByRole('main')).toContainText('4 tín chỉ');
  await expect(page.getByRole('main')).toContainText('Bắt buộc');
  const session = await (await page.request.get('/api/v1/auth/session')).json();
  expect(
    (
      await page.request.post('/api/v1/academic/records', {
        headers: { 'X-CSRF-Token': session.csrfToken },
        data: {
          courseCode: 'IS207',
          courseName: 'Nhãn kết quả cá nhân giữ nguyên',
          credits: 3.5,
          grade: 8.5,
          semester: 'Học kỳ tự nhập',
        },
      })
    ).status(),
  ).toBe(201);
  const savedRecords = await (
    await page.request.get('/api/v1/academic/records')
  ).json();
  await page.goto('/academic');
  await expect(profile).toContainText('Hệ thống thông tin quản lý');
  await profile.getByRole('button', { name: 'Chỉnh sửa hồ sơ' }).click();
  await profile
    .getByRole('combobox', { name: 'Chuyên ngành', exact: true })
    .selectOption('is-healthcare');
  page.once('dialog', (d) => d.dismiss());
  await profile
    .getByRole('button', { name: 'Lưu hồ sơ học tập', exact: true })
    .click();
  expect(
    (await (await page.request.get('/api/v1/academic/profile')).json()).profile
      .programId,
  ).toBe('uit-is-2024-management');
  page.once('dialog', (d) => d.accept());
  await profile
    .getByRole('button', { name: 'Lưu hồ sơ học tập', exact: true })
    .click();
  await inspectCourse('IS344', true);
  await inspectCourse('IS336', false);
  expect(
    await (await page.request.get('/api/v1/academic/records')).json(),
  ).toEqual(savedRecords);
  await profile.getByRole('button', { name: 'Chỉnh sửa hồ sơ' }).click();
  await profile
    .getByRole('combobox', { name: 'Năm nhập học', exact: true })
    .selectOption('2025');
  await expect(
    profile.getByRole('combobox', { name: 'Chuyên ngành', exact: true }),
  ).toHaveCount(0);
  const semesters = profile.getByRole('combobox', {
    name: 'Học kỳ hiện tại',
    exact: true,
  });
  await expect(semesters.locator('option[value="year-3-term-1"]')).toHaveCount(
    0,
  );
  await expect(
    semesters.locator('option[value="year-2-term-2"]'),
  ).toHaveJSProperty('disabled', true);
  await semesters.selectOption('year-2-term-1');
  await page.screenshot({
    path: testInfo.outputPath('profile-2025-semesters.png'),
    fullPage: true,
  });
  page.once('dialog', (d) => d.accept());
  await profile
    .getByRole('button', { name: 'Lưu hồ sơ học tập', exact: true })
    .click();
  await page
    .getByRole('region', { name: 'Kỳ 1 – Năm 1', exact: true })
    .getByRole('button', { name: 'Thêm môn học' })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    'Chưa có chương trình phù hợp đã nhập.',
  );
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Đóng', exact: true })
    .click();
  expect(
    await (await page.request.get('/api/v1/academic/records')).json(),
  ).toEqual(savedRecords);
  expect(
    await (await page.request.get('/api/v1/registration-plans')).json(),
  ).toEqual([]);
  await page.reload();
  await page
    .getByRole('button', { name: 'Đối chiếu điểm cũ vào học kỳ', exact: true })
    .click();
  await expect(page.getByRole('dialog')).toContainText(
    'Nhãn kết quả cá nhân giữ nguyên',
  );
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Đóng', exact: true })
    .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
