import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type CatalogDataset } from '../src/domain/course-catalog/catalog.rules.ts';
import { mergeCurriculaCatalog } from '../src/domain/curricula/curriculum.rules.ts';
import { readdirSync } from 'node:fs';

const originalData = JSON.parse(
  readFileSync(resolve('test-support/reference-data/course-catalog.json'), 'utf8'),
) as CatalogDataset;
const data = mergeCurriculaCatalog(
  originalData,
  readdirSync(resolve('../data/current/curricula'))
    .filter((f) => f.endsWith('.json'))
    .map((f) =>
      JSON.parse(readFileSync(resolve('../data/current/curricula', f), 'utf8')),
    ),
);
async function search(page: Page, query: string) {
  await page.getByRole('searchbox').fill(query);
  const response = page.waitForResponse(
    (r) =>
      r.url().includes('/api/v1/courses?') &&
      new URL(r.url()).searchParams.get('q') === query &&
      r.status() === 200,
  );
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await response;
  await expect(page.locator('.catalog-card').first()).toBeVisible();
}
test('actual shared catalog: summaries, expansion, unavailable documents, explicit context, search, pagination and theme', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const registered = await page.request.post('/api/v1/auth/register', {
    data: {
      email: `catalog-cards-${randomBytes(10).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
      displayName: 'Kiểm thử thẻ môn học',
    },
  });
  expect(registered.status()).toBe(201);
  const session = await registered.json();
  const profile = await (
    await page.request.get('/api/v1/academic/profile')
  ).json();
  expect(
    (
      await page.request.put('/api/v1/academic/profile', {
        headers: { 'X-CSRF-Token': session.csrfToken },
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
      })
    ).status(),
  ).toBe(200);
  const options = await (
    await page.request.get('/api/v1/courses/options')
  ).json();
  expect(options.recommendedProgramId).toBe('uit-is-2024-management');
  const writes: string[] = [];
  page.on('request', (request) => {
    if (
      request.url().includes('/api/v1/') &&
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method())
    )
      writes.push(request.method() + ' ' + request.url());
  });
  const downloads: string[] = [];
  page.on('download', (download) =>
    downloads.push(download.suggestedFilename()),
  );
  const capture = async (name: string) => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `../docs/ui-ux/screenshots/catalog-cards-${info.project.name}-${name}.png`,
      fullPage: true,
      style: '.skip-link { visibility: hidden !important; }',
    });
  };
  await page.goto('/courses');
  await expect(page.locator('html')).toHaveAttribute(
    'data-theme',
    info.project.name.startsWith('dark') ? 'dark' : 'light',
  );
  await expect(page.locator('.catalog-count')).toHaveText(
    `${data.courses.length} môn học phù hợp`,
  );
  await expect(page).toHaveURL(/\/courses$/);
  await expect(
    page.getByRole('combobox', { name: 'Chương trình đào tạo' }),
  ).toHaveValue('');
  await expect(
    page.getByRole('button', { name: 'Bắt buộc', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Tự chọn', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('.catalog-card')).toHaveCount(20);
  const first = await page.locator('.catalog-code').allTextContents();
  await capture('general');
  await page.getByRole('button', { name: 'Trang sau', exact: true }).click();
  await expect(page.locator('.catalog-pagination')).toContainText('Trang 2');
  const second = await page.locator('.catalog-code').allTextContents();
  expect(first.filter((code) => second.includes(code))).toEqual([]);

  await search(page, 'ACCT3603');
  let card = page.locator('.catalog-card');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Chưa có thông tin tín chỉ');
  await expect(card.locator('.catalog-summary')).toHaveText(
    data.courses.find((c) => c.code === 'ACCT3603')!.description!,
  );
  await expect(card.getByRole('button', { name: /Xem thêm/ })).toHaveCount(0);
  const documents = card.locator('.catalog-documents');
  await expect(documents).toHaveText('Tài liệu môn họcChưa có tài liệu');
  expect(
    await documents
      .locator('span')
      .evaluate((node) => getComputedStyle(node).textDecorationLine),
  ).toContain('underline');
  await expect(documents.locator('a,button,input,[tabindex]')).toHaveCount(0);
  expect(
    await documents.evaluate((node) => node.closest('a,button') === null),
  ).toBe(true);
  await documents.click();
  await expect(page).toHaveURL(/q=ACCT3603/);
  await capture('short');

  await search(page, 'ACCT5123');
  card = page.locator('.catalog-card');
  const expansion = card.getByRole('button', { name: /Xem thêm/ });
  await expect(expansion).toHaveAttribute('aria-expanded', 'false');
  const collapsed = await card
    .locator('.catalog-summary')
    .evaluate((node) => node.clientHeight);
  await expansion.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(expansion).toBeFocused();
  expect(
    await expansion.evaluate((node) => getComputedStyle(node).outlineStyle),
  ).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(card.getByRole('button', { name: /Thu gọn/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(
    await card
      .locator('.catalog-summary')
      .evaluate((node) => node.clientHeight),
  ).toBeGreaterThan(collapsed);
  await capture('expanded');
  await card.getByRole('button', { name: /Thu gọn/ }).click();
  await expect(card.getByRole('button', { name: /Xem thêm/ })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  await search(page, 'CE105');
  await expect(page.locator('.catalog-summary')).toContainText('\n- Tín hiệu');
  if (await page.locator('.catalog-expand').isVisible())
    await page.locator('.catalog-expand').click();
  await capture('bullets');
  await search(page, 'CS339');
  await expect(page.locator('.catalog-summary')).toContainText(
    'This course covers natural language processing',
  );
  if (await page.locator('.catalog-expand').isVisible())
    await page.locator('.catalog-expand').click();
  await capture('english');
  for (const query of ['cs114', 'CS', 'Máy học', 'may hoc', 'xu ly ngon ngu']) {
    await search(page, query);
    const expected = await (
      await page.request.get('/api/v1/courses?q=' + encodeURIComponent(query))
    ).json();
    await expect(page.locator('.catalog-count')).toHaveText(
      `${expected.total} môn học phù hợp`,
    );
  }
  await search(page, 'IS207');
  await expect(page.locator('.catalog-card').first()).toContainText(
    '4 tín chỉ',
  );
  await page
    .getByRole('combobox', { name: 'Chương trình đào tạo' })
    .selectOption('uit-is-2024-management');
  await expect(page.locator('.catalog-classification')).toHaveText('Bắt buộc');
  await capture('verified');
  await page.getByRole('button', { name: 'Tự chọn', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'Không tìm thấy môn học',
  );
  await page.getByRole('button', { name: 'Đặt lại bộ lọc' }).click();
  await expect(page.locator('.catalog-count')).toHaveText(
    `${data.courses.length} môn học phù hợp`,
  );
  await search(page, 'IS207');
  await page
    .getByRole('link', { name: 'IS207 — Phát triển ứng dụng web', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/courses\/IS207/);
  await expect(page.locator('.catalog-description')).toHaveText(
    data.courses.find((c) => c.code === 'IS207')!.description!,
  );
  await expect(
    page.getByRole('combobox', { name: 'Chương trình đào tạo' }),
  ).toHaveValue('');
  await page.getByRole('link', { name: 'Về danh mục môn học' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('IS207');
  expect(writes).toEqual([]);
  expect(downloads).toEqual([]);
  expect(errors).toEqual([]);
});
