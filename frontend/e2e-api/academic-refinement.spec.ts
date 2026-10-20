import { test, expect } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import type {
  PlanAttempt,
  SemesterPlan,
} from '../../backend/src/academic/semester-plan.rules';

test('single grade column preserves both grade fields, legacy history, curriculum and GPA through edits', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const profileDeletes: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (r.method() === 'DELETE' && r.url().endsWith('/academic/profile'))
      profileDeletes.push(r.url());
  });
  const registered = await page.request.post('/api/v1/auth/register', {
    data: {
      displayName: 'Kiểm thử kế hoạch học tập',
      email: `academic-ui-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    },
  });
  expect(registered.status()).toBe(201);
  const headers = {
    'X-CSRF-Token': (await registered.json()).csrfToken as string,
  };
  const initialProfile = await (
    await page.request.get('/api/v1/academic/profile')
  ).json();
  expect(
    (
      await page.request.put('/api/v1/academic/profile', {
        headers,
        data: {
          universityId: 'uit',
          majorId: 'information-systems',
          admissionYear: 2024,
          trainingModeId: 'regular',
          specializationId: 'is-management',
          programId: '',
          currentSemesterId: 'year-3-term-1',
          revision: initialProfile.revision,
        },
      })
    ).status(),
  ).toBe(200);
  const rawResponse = await page.request.post('/api/v1/academic/records', {
    headers,
    data: {
      courseCode: 'LEGACY-UI',
      courseName: 'Kết quả gốc cần đối chiếu',
      credits: 3,
      grade: 90,
      semester: 'Học kỳ tự nhập cũ',
    },
  });
  expect(rawResponse.status()).toBe(201);
  const raw = await rawResponse.json();
  const rawBefore = await (
    await page.request.get('/api/v1/academic/records')
  ).json();
  const curriculumBefore = await (
    await page.request.get('/api/v1/academic/curriculum')
  ).json();
  const base = (
    courseCode: string,
    semester: number,
    credits: number,
    values: Partial<PlanAttempt>,
  ): PlanAttempt => ({
    id: randomUUID(),
    courseCode,
    courseName: 'Môn kiểm thử có tên dài để kiểm tra bố cục ' + courseCode,
    semester,
    credits,
    lectureCredits: null,
    practiceCredits: null,
    actual: null,
    expected: null,
    kind: 'numeric',
    result: 'unknown',
    attemptType: 'initial',
    catalogCode: null,
    programId: null,
    ...values,
  });
  const plan: SemesterPlan = {
    version: 1,
    semesterCount: 8,
    target: 7.5,
    attempts: [
      base('SYN-A', 1, 3, { actual: 6, expected: 9 }),
      base('SYN-B', 1, 2, { expected: 8 }),
      base('SYN-A', 2, 3, { expected: 9, attemptType: 'retake' }),
      base('PE231', 1, 0, { kind: 'conditional', result: 'passed' }),
      base('SYN-BLANK', 3, 3, {}),
      base('SYN-FUTURE', 6, 2, { expected: 7 }),
      base('SYN-CURRENT-A', 5, 1, { actual: 8 }),
      base('SYN-CURRENT-P', 5, 1, { expected: 9 }),
    ],
  };
  const saved = await page.request.put('/api/v1/users/me/workspace/plan', {
    headers,
    data: { revision: 0, plan },
  });
  expect(saved.status()).toBe(200);
  const baseline = await saved.json();
  expect(baseline.calculation.actual.cumulativeAverage).toBe(6.5);
  expect(baseline.calculation.projected.earnedCredits).toBe(9);
  await page.goto('/academic');
  const planner = page.getByRole('region', {
    name: 'Kế hoạch học kỳ',
    exact: true,
  });
  const term = (name: string) =>
    planner.getByRole('region', { name, exact: true });
  const first = term('Kỳ 1 – Năm 1');
  const summary = planner.locator('.gpa-summary');
  await expect(first.locator('thead th')).toHaveText([
    'Môn học',
    'TC',
    'Điểm',
    'Sửa',
  ]);
  await expect(page.locator('.record-panel, .academic-curriculum')).toHaveCount(
    0,
  );
  await expect(
    page.getByRole('heading', {
      name: /Kết quả học tập đã nhập|Các môn trong chương trình/,
    }),
  ).toHaveCount(0);
  await expect(page.locator('.academic-profile-section')).toHaveCSS(
    'background-color',
    'rgb(21, 56, 109)',
  );
  await expect(first.locator('.panel-heading')).toHaveCSS(
    'background-color',
    'rgb(222, 244, 240)',
  );
  await expect(term('Kỳ 2 – Năm 1').locator('.panel-heading')).toHaveCSS(
    'background-color',
    'rgb(255, 240, 205)',
  );
  await expect(summary.locator('.gpa-current dd')).toHaveText('6.50');
  await expect(summary.locator('.gpa-projected dd')).toHaveText(
    baseline.calculation.projected.cumulativeAverage.toFixed(2),
  );
  await expect(
    first.getByRole('spinbutton', { name: 'Điểm thực tế SYN-A', exact: true }),
  ).toHaveValue('6');
  await expect(
    first.getByRole('spinbutton', { name: 'Điểm dự kiến SYN-A', exact: true }),
  ).toHaveCount(0);
  await expect(
    first.getByRole('spinbutton', { name: 'Điểm dự kiến SYN-B', exact: true }),
  ).toHaveValue('8');
  await expect(
    term('Kỳ 1 – Năm 3').getByRole('spinbutton', {
      name: 'Điểm thực tế SYN-CURRENT-A',
      exact: true,
    }),
  ).toHaveValue('8');
  await expect(
    term('Kỳ 1 – Năm 3').getByRole('spinbutton', {
      name: 'Điểm dự kiến SYN-CURRENT-P',
      exact: true,
    }),
  ).toHaveValue('9');
  await expect(
    first.getByRole('combobox', { name: 'Kết quả PE231', exact: true }),
  ).toHaveValue('passed');
  const save = planner.getByRole('button', {
    name: 'Lưu kế hoạch',
    exact: true,
  });
  const actual = first.getByRole('spinbutton', {
    name: 'Điểm thực tế SYN-A',
    exact: true,
  });
  await actual.fill('11');
  await expect(planner.getByRole('alert')).toContainText(
    'Kế hoạch không hợp lệ',
  );
  await expect(save).toBeDisabled();
  await actual.fill('7.55');
  await expect(save).toBeDisabled();
  await actual.fill('7.5');
  const blank = term('Kỳ 1 – Năm 2').getByRole('spinbutton', {
    name: 'Điểm thực tế SYN-BLANK',
    exact: true,
  });
  await expect(blank).toHaveValue('');
  await blank.fill('0');
  await blank.fill('');
  await save.click();
  await expect(save).toBeDisabled();
  let stored = await (
    await page.request.get('/api/v1/users/me/workspace')
  ).json();
  expect(
    stored.plan.attempts.find((a: PlanAttempt) => a.courseCode === 'SYN-BLANK')
      .actual,
  ).toBeNull();
  expect(
    stored.plan.attempts.find(
      (a: PlanAttempt) => a.courseCode === 'SYN-A' && a.semester === 1,
    ).expected,
  ).toBe(9);
  await first
    .getByRole('spinbutton', { name: 'Điểm dự kiến SYN-B', exact: true })
    .fill('8.5');
  await first
    .getByRole('button', { name: 'Chọn loại điểm SYN-B', exact: true })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('combobox', { name: 'Loại điểm', exact: true })
    .selectOption('actual');
  await expect(
    dialog.getByLabel('Điểm cuối môn (0–10)', { exact: true }),
  ).toHaveValue('');
  await dialog
    .getByRole('button', { name: 'Dùng điểm dự kiến làm thực tế', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await expect(
    first.getByRole('spinbutton', { name: 'Điểm thực tế SYN-B', exact: true }),
  ).toHaveValue('8.5');
  await blank.fill('5');
  await term('Kỳ 2 – Năm 3')
    .getByRole('spinbutton', { name: 'Điểm dự kiến SYN-FUTURE', exact: true })
    .fill('7.5');
  await expect(summary).toContainText('Kịch bản dự kiến đạt mục tiêu.');
  await save.click();
  await expect(save).toBeDisabled();
  stored = await (await page.request.get('/api/v1/users/me/workspace')).json();
  expect(
    stored.plan.attempts.find((a: PlanAttempt) => a.courseCode === 'SYN-B')
      .expected,
  ).toBe(8.5);
  expect(stored.calculation.projected.earnedCredits).toBe(12);
  expect(stored.calculation.projected.cumulativeAverage).toBe(7.58);
  await expect(summary.locator('.gpa-projected dd')).toHaveText('7.58');
  await expect(summary.locator('.gpa-progression thead th')).toHaveText([
    'Học kỳ',
    'Thực tế',
    'Dự kiến',
  ]);
  await expect(summary.locator('.gpa-progression tbody tr')).toHaveCount(5);
  await expect(
    summary
      .getByRole('row')
      .filter({
        has: page.getByRole('rowheader', { name: 'Kỳ 2 · N3', exact: true }),
      })
      .locator('td')
      .first(),
  ).toHaveText('Chưa có');
  await expect(term('Kỳ 2 – Năm 1').locator('.semester-average')).toContainText(
    'ĐTBHK dự kiến: 9.00',
  );

  // Each original raw record remains inspectable; reconciliation explicitly creates one plan attempt.
  await planner
    .getByRole('button', { name: 'Đối chiếu điểm cũ vào học kỳ', exact: true })
    .click();
  await expect(dialog).toContainText('90');
  await dialog
    .getByRole('button', { name: 'Chọn học kỳ và đối chiếu', exact: true })
    .click();
  await expect(
    dialog.getByLabel('Điểm cuối môn (0–10)', { exact: true }),
  ).toHaveValue('');
  await dialog
    .getByRole('combobox', { name: 'Học kỳ', exact: true })
    .selectOption('1');
  await dialog
    .getByRole('combobox', { name: 'Loại điểm', exact: true })
    .selectOption('actual');
  await dialog.getByLabel('Điểm cuối môn (0–10)', { exact: true }).fill('8');
  await dialog
    .getByRole('checkbox', { name: /Tôi đã đối chiếu học kỳ/ })
    .check();
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await save.click();
  await expect(save).toBeDisabled();
  await planner
    .getByRole('button', { name: 'Đối chiếu điểm cũ vào học kỳ', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Mở lần học đã đối chiếu', exact: true })
    .click();
  await expect(
    dialog.getByLabel('Điểm cuối môn (0–10)', { exact: true }),
  ).toHaveValue('8');
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  stored = await (await page.request.get('/api/v1/users/me/workspace')).json();
  expect(
    stored.plan.attempts.filter(
      (a: PlanAttempt) => a.id === 'legacy:' + raw.id,
    ),
  ).toHaveLength(1);
  expect(
    await (await page.request.get('/api/v1/academic/records')).json(),
  ).toEqual(rawBefore);

  await first
    .getByRole('button', { name: 'Thêm môn học', exact: true })
    .click();
  await dialog.getByLabel('Tìm môn theo mã hoặc tên').fill('IT001');
  await dialog.getByRole('checkbox', { name: /IT001/ }).check();
  await dialog
    .getByRole('button', { name: 'Thêm 1 môn đã chọn', exact: true })
    .click();
  await first
    .getByRole('button', { name: 'Sửa lần học IT001', exact: true })
    .click();
  await dialog
    .getByLabel('Tên môn', { exact: true })
    .fill('Tên môn cá nhân giữ riêng');
  await dialog
    .getByRole('checkbox', { name: 'Biết tín chỉ lý thuyết / thực hành' })
    .check();
  await dialog.getByLabel('Tín chỉ thực hành', { exact: true }).fill('1');
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await save.click();
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(
    first.getByRole('spinbutton', { name: 'Điểm thực tế SYN-A', exact: true }),
  ).toHaveValue('7.5');
  await expect(first).toContainText('Tên môn cá nhân giữ riêng');
  const second = term('Kỳ 2 – Năm 1');
  await second
    .getByRole('button', { name: 'Thêm môn học', exact: true })
    .click();
  await dialog.getByLabel('Tìm môn theo mã hoặc tên').fill('IT001');
  await dialog.getByRole('checkbox', { name: /IT001/ }).check();
  page.once('dialog', (d) => d.accept());
  await dialog
    .getByRole('button', { name: 'Thêm 1 môn đã chọn', exact: true })
    .click();
  await second
    .getByRole('button', { name: 'Sửa lần học IT001', exact: true })
    .click();
  await expect(
    dialog.getByRole('combobox', { name: 'Lần học', exact: true }),
  ).toHaveValue('retake');
  await dialog
    .getByRole('combobox', { name: 'Lần học', exact: true })
    .selectOption('improvement');
  await dialog.getByLabel('Tổng tín chỉ', { exact: true }).fill('5');
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await expect(second).toContainText('Cải thiện');
  await second
    .getByRole('button', { name: 'Sửa lần học IT001', exact: true })
    .click();
  page.once('dialog', (d) => d.accept());
  await dialog
    .getByRole('button', { name: 'Xóa lần học', exact: true })
    .click();
  await expect(
    second.getByRole('button', { name: 'Sửa lần học IT001', exact: true }),
  ).toHaveCount(0);
  await second
    .getByRole('button', { name: 'Thêm môn học', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Nhập môn thủ công', exact: true })
    .click();
  await dialog.getByLabel('Mã môn', { exact: true }).fill('CUSTOM-UI');
  await dialog
    .getByLabel('Tên môn', { exact: true })
    .fill('Môn tự chọn cá nhân');
  await dialog.getByLabel('Tổng tín chỉ', { exact: true }).fill('2.5');
  await dialog
    .getByRole('combobox', { name: 'Loại điểm', exact: true })
    .selectOption('expected');
  await dialog.getByLabel('Điểm cuối môn (0–10)', { exact: true }).fill('7.5');
  await dialog
    .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
    .click();
  await expect(
    second.getByRole('spinbutton', {
      name: 'Điểm dự kiến CUSTOM-UI',
      exact: true,
    }),
  ).toHaveValue('7.5');
  await second
    .getByRole('button', { name: 'Sửa lần học CUSTOM-UI', exact: true })
    .click();
  page.once('dialog', (d) => d.accept());
  await dialog
    .getByRole('button', { name: 'Xóa lần học', exact: true })
    .click();
  await save.click();
  await expect(save).toBeDisabled();
  const profile = page.locator('.academic-profile-section');
  await expect(
    profile.getByRole('button', { name: 'Xóa hồ sơ học tập', exact: true }),
  ).toHaveCount(0);
  await profile
    .getByRole('button', { name: 'Chỉnh sửa hồ sơ', exact: true })
    .click();
  page.once('dialog', (d) => d.dismiss());
  await profile
    .getByRole('button', { name: 'Xóa hồ sơ học tập', exact: true })
    .click();
  await expect(
    profile.getByRole('combobox', { name: 'Chuyên ngành', exact: true }),
  ).toHaveValue('is-management');
  await profile
    .getByRole('button', { name: 'Hủy chỉnh sửa', exact: true })
    .click();
  expect(profileDeletes).toEqual([]);
  await planner
    .getByRole('button', { name: 'Thêm năm học', exact: true })
    .click();
  await expect(term('Kỳ 1 – Năm 5').locator('.panel-heading')).toHaveCSS(
    'background-color',
    'rgb(222, 244, 240)',
  );
  await expect(term('Kỳ 2 – Năm 5').locator('.panel-heading')).toHaveCSS(
    'background-color',
    'rgb(255, 240, 205)',
  );
  await save.click();
  await expect(save).toBeDisabled();
  if ((page.viewportSize()?.width ?? 0) >= 1300) {
    expect((await summary.boundingBox())!.width).toBeGreaterThanOrEqual(320);
    const left = await first.boundingBox(),
      right = await term('Kỳ 2 – Năm 1').boundingBox();
    expect(left!.y).toBe(right!.y);
    expect((await first.locator('.panel-heading').boundingBox())!.height).toBe(
      (await term('Kỳ 2 – Năm 1').locator('.panel-heading').boundingBox())!
        .height,
    );
    expect(
      await first
        .locator('.table-scroll')
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
  await expect(page.locator('.toast')).toHaveCSS('opacity', '0');
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: testInfo.outputPath('academic-refinement.png'),
    fullPage: true,
  });
  await first.screenshot({
    path: testInfo.outputPath('academic-first-semester.png'),
  });
  await summary.screenshot({
    path: testInfo.outputPath('academic-gpa-summary.png'),
    style: '.skip-link{visibility:hidden!important}',
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    await (await page.request.get('/api/v1/academic/records')).json(),
  ).toEqual(rawBefore);
  expect(
    await (await page.request.get('/api/v1/academic/curriculum')).json(),
  ).toEqual(curriculumBefore);
  await page.goto('/courses');
  await page.getByRole('searchbox').fill('IT001');
  await page.getByRole('searchbox').press('Enter');
  await expect(page.locator('.catalog-list')).toContainText('IT001');
  expect(errors).toEqual([]);
});
