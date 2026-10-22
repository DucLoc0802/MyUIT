import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';

test('real curricula: selection, specializations, semester edits, reload, safeguards and preserved grades', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('dialog', (d) => d.accept());
  const password = randomBytes(24).toString('hex');
  const response = await page.request.post('/api/v1/auth/register', {
    data: {
      email:
        'curriculum-browser-' +
        randomBytes(10).toString('hex') +
        '@example.com',
      password,
      displayName: 'Kiểm thử chương trình',
    },
  });
  expect(response.status()).toBe(201);
  const session = await response.json(),
    headers = { 'X-CSRF-Token': session.csrfToken };
  try {
    const options = await (await page.request.get('/api/v1/curricula')).json();
    expect(options).toHaveLength(12);
    const version = (id: string) =>
      options.find((o: { id: string }) => o.id === id).versionId;
    const workspace = await (
      await page.request.get('/api/v1/users/me/workspace')
    ).json();
    const retained = {
      id: 'existing-grade',
      courseCode: 'IS201',
      courseName: 'Kết quả được giữ nguyên',
      semester: 1,
      credits: 4,
      lectureCredits: 3,
      practiceCredits: 1,
      actual: 8,
      expected: null,
      kind: 'numeric',
      result: 'unknown',
      attemptType: 'initial',
      catalogCode: 'IS201',
      programId: null,
    };
    expect(
      (
        await page.request.put('/api/v1/users/me/workspace/plan', {
          headers,
          data: {
            revision: workspace.revision,
            plan: { ...workspace.plan, attempts: [retained] },
          },
        })
      ).status(),
    ).toBe(200);
    await page.goto('/academic');
    await expect(page.locator('html')).toHaveAttribute(
      'data-theme',
      info.project.name.startsWith('dark') ? 'dark' : 'light',
    );
    await expect(
      page.getByRole('heading', { name: 'Kế hoạch học tập', exact: true }),
    ).toBeVisible();
    const browser = page.getByRole('region', {
      name: 'Chương trình đào tạo tham khảo',
    });
    await expect(
      browser.getByRole('combobox', {
        name: 'Chương trình tham khảo',
        exact: true,
      }),
    ).toHaveValue('');
    await expect(
      browser.getByText(
        'Chọn chương trình để xem nhóm kiến thức và thêm môn vào kế hoạch cá nhân.',
        { exact: true },
      ),
    ).toBeVisible();
    await browser
      .getByRole('combobox', { name: 'Chương trình tham khảo', exact: true })
      .selectOption(version('he-thong-thong-tin'));
    await expect(
      browser.getByText(
        'Chọn một chuyên ngành để xem môn bắt buộc của chuyên ngành đó. Không cộng yêu cầu của cả hai chuyên ngành.',
        { exact: true },
      ),
    ).toBeVisible();
    await browser
      .getByRole('combobox', { name: 'Chuyên ngành tham khảo', exact: true })
      .selectOption('is-management');
    await expect(
      browser.getByRole('combobox', {
        name: 'Chuyên ngành tham khảo',
        exact: true,
      }),
    ).toHaveValue('is-management');
    await browser
      .getByRole('button', { name: 'Lưu lựa chọn chương trình', exact: true })
      .click();
    await expect(browser.getByRole('status')).toContainText(
      'Đã lưu lựa chọn chương trình',
    );
    await browser
      .getByRole('searchbox', {
        name: 'Tìm môn trong chương trình',
        exact: true,
      })
      .fill('IS336');
    await browser
      .getByRole('combobox', { name: 'Học kỳ dự kiến', exact: true })
      .selectOption('2');
    await browser
      .getByRole('button', { name: 'Thêm IS336', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
    ).toBeDisabled();
    const readPlan = async () =>
      (await (await page.request.get('/api/v1/users/me/workspace')).json())
        .plan;
    let stored = await readPlan();
    expect(
      stored.attempts.find(
        (a: { courseCode: string }) => a.courseCode === 'IS336',
      ).semester,
    ).toBe(2);
    expect(
      stored.attempts.find((a: { id: string }) => a.id === retained.id),
    ).toEqual(retained);
    await page
      .getByRole('button', { name: 'Sửa lần học IS336', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('combobox', { name: 'Học kỳ', exact: true })
      .selectOption('3');
    await page
      .getByRole('button', { name: 'Áp dụng vào kế hoạch', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
    ).toBeDisabled();
    await page.reload();
    await expect(
      browser.getByRole('combobox', {
        name: 'Chuyên ngành tham khảo',
        exact: true,
      }),
    ).toHaveValue('is-management');
    stored = await readPlan();
    expect(
      stored.attempts.find(
        (a: { courseCode: string }) => a.courseCode === 'IS336',
      ).semester,
    ).toBe(3);
    await browser
      .getByRole('combobox', { name: 'Chuyên ngành tham khảo', exact: true })
      .selectOption('is-healthcare');
    await browser
      .getByRole('button', { name: 'Lưu lựa chọn chương trình', exact: true })
      .click();
    await expect(browser.getByRole('status')).toContainText('Đã lưu lựa chọn');
    await browser
      .getByRole('searchbox', {
        name: 'Tìm môn trong chương trình',
        exact: true,
      })
      .fill('IS344');
    await expect(
      browser.getByRole('button', { name: 'Thêm IS344', exact: true }),
    ).toBeVisible();
    await expect(
      browser.getByRole('button', { name: 'Thêm IS336', exact: true }),
    ).toHaveCount(0);
    expect((await readPlan()).attempts).toEqual(stored.attempts);
    await browser
      .getByRole('combobox', { name: 'Phương án dự kiến', exact: true })
      .selectOption('project_and_seminar');
    await browser.getByLabel('IS406 · 3 TC', { exact: true }).check();
    await expect(
      browser.getByText(/Một môn 3 TC không đủ yêu cầu 4 TC/),
    ).toBeVisible();
    await browser
      .getByRole('button', { name: 'Lưu lựa chọn chương trình', exact: true })
      .click();
    await expect(browser.getByRole('status')).toContainText('Đã lưu lựa chọn');
    expect(
      (
        await (
          await page.request.get('/api/v1/academic/curriculum-selection')
        ).json()
      ).assessment.seminarCreditState,
    ).toBe('insufficient');
    await browser
      .getByRole('searchbox', {
        name: 'Tìm môn trong chương trình',
        exact: true,
      })
      .fill('');
    await capture(page, `httt-${info.project.name}`);
    await browser
      .getByRole('combobox', { name: 'Chương trình tham khảo', exact: true })
      .selectOption(version('truyen-thong-da-phuong-tien'));
    await expect(browser.getByText(/Tổng khai báo: 120 TC/)).toBeVisible();
    await expect(
      browser.getByRole('combobox', {
        name: 'Chuyên ngành tham khảo',
        exact: true,
      }),
    ).toHaveCount(0);
    await browser
      .getByRole('combobox', { name: 'Phương án dự kiến', exact: true })
      .selectOption('project_and_seminar');
    await browser.getByLabel('MM205 · 4 TC', { exact: true }).check();
    await browser
      .getByRole('button', { name: 'Lưu lựa chọn chương trình', exact: true })
      .click();
    await expect(browser.getByRole('status')).toContainText('Đã lưu lựa chọn');
    await browser
      .getByRole('searchbox', {
        name: 'Tìm môn trong chương trình',
        exact: true,
      })
      .fill('MM205');
    for (const allocation of await browser
      .getByRole('combobox', { name: /Phân bổ tín chỉ MM205/ })
      .all())
      await expect(allocation).toBeDisabled();
    await capture(page, `multimedia-${info.project.name}`);
    await browser
      .getByRole('combobox', { name: 'Chương trình tham khảo', exact: true })
      .selectOption(version('ky-thuat-phan-mem'));
    await browser
      .getByRole('combobox', { name: 'Phương án dự kiến', exact: true })
      .selectOption('project_and_seminar');
    await expect(
      browser
        .getByRole('group', { name: 'Chuyên đề đủ điều kiện trong danh sách' })
        .getByRole('checkbox'),
    ).toHaveCount(4);
    await expect(browser.getByLabel(/SE409 ·/)).toHaveCount(0);
    await browser
      .getByRole('searchbox', {
        name: 'Tìm môn trong chương trình',
        exact: true,
      })
      .fill('MM225');
    await expect(
      browser.getByRole('button', { name: 'Thêm MM225', exact: true }),
    ).toBeDisabled();
    await browser
      .getByRole('button', { name: 'Lưu lựa chọn chương trình', exact: true })
      .click();
    await expect(browser.getByRole('status')).toContainText('Đã lưu lựa chọn');
    await page
      .getByRole('button', { name: 'Sửa lần học IS336', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Xóa lần học', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Lưu kế hoạch', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Lưu kế hoạch', exact: true }),
    ).toBeDisabled();
    expect((await readPlan()).attempts).toEqual([retained]);
    await page.goto('/courses');
    await page.getByRole('searchbox').fill('SE409');
    await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
    await expect(page.locator('.catalog-card').first()).toContainText('SE409');
    await capture(page, `catalog-${info.project.name}`);
    await page.goto('/courses?programId=reference-he-thong-thong-tin&q=IS201');
    const sharedCard = page.locator('.catalog-card').first();
    await expect(sharedCard).toContainText('IS201');
    await sharedCard
      .getByText('Yêu cầu theo chuyên ngành', { exact: true })
      .click();
    await expect(
      sharedCard.getByText('Hệ thống thông tin quản lý: Bắt buộc', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      sharedCard.getByText('Hệ thống thông tin y tế: Bắt buộc', {
        exact: true,
      }),
    ).toBeVisible();
    await sharedCard.getByRole('link').click();
    await expect(
      page.getByRole('heading', {
        name: 'Yêu cầu theo chuyên ngành',
        exact: true,
      }),
    ).toBeVisible();
    await capture(page, `catalog-context-${info.project.name}`);
    expect(errors).toEqual([]);
  } finally {
    // Historical HTTP suite cleanup also uses its documented HTTP boundary;
    // the frontend test project no longer imports a database client.
    await page.request.delete('/api/v1/users/me/personal-data', { headers, data: { password, confirmation: 'XÓA DỮ LIỆU' } });
  }
});
async function capture(page: Page, name: string) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `../docs/ui-ux/screenshots/curriculum-${name}.png`,
    fullPage: true,
    style: '.skip-link {visibility:hidden !important}',
  });
}
