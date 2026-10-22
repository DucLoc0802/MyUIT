import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CatalogResult } from '../src/domain/course-catalog/catalog.rules.ts';

const plan = JSON.parse(
  readFileSync(
    resolve(
      'test-support/reference-data/technology-review/review-v2/publication-plan.json',
    ),
    'utf8',
  ),
) as { relationships: { courseCode: string; technologyId: string }[] };

test('owner-approved 68 relationships are live; all 55 pending candidates stay private', async ({
  page,
}, info) => {
  const registered = await page.request.post('/api/v1/auth/register', {
    data: {
      email: `approved-tech-${randomBytes(10).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
      displayName: 'Kiểm thử nhãn đã duyệt',
    },
  });
  expect(registered.status()).toBe(201);
  const actual: string[] = [];
  const tagged = new Set<string>();
  let count = 0;
  for (let n = 1; ; n++) {
    const response = await page.request.get(
      `/api/v1/courses?page=${n}&pageSize=50`,
    );
    expect(response.status()).toBe(200);
    const result = (await response.json()) as CatalogResult;
    count += result.items.length;
    for (const course of result.items)
      for (const tag of course.technologies ?? []) {
        expect(Object.keys(tag).sort()).toEqual(['id', 'name']);
        actual.push(`${course.code}/${tag.id}`);
        tagged.add(course.code);
      }
    if (count >= result.total) break;
  }
  expect(actual.sort()).toEqual(
    plan.relationships.map((r) => `${r.courseCode}/${r.technologyId}`).sort(),
  );
  expect(actual).toHaveLength(68);
  expect(tagged.size).toBe(46);
  const writes: string[] = [];
  page.on('request', (r) => {
    if (
      r.url().includes('/api/v1/') &&
      !['GET', 'HEAD', 'OPTIONS'].includes(r.method())
    )
      writes.push(r.method());
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const [code, names] of [
    ['IS216', ['Java']],
    ['CS116', ['Python']],
    ['CE119', ['FPGA', 'Quartus', 'Assembly']],
    ['NT118', ['Android', 'Java', 'HTML', 'CSS', 'JavaScript']],
    ['ACCT5123', ['SAP']],
    ['CS114', []],
    ['ACCT3603', []],
    ['CS221', []],
    ['IE213', []],
    ['CE421', []],
    ['CE434', []],
  ] as const) {
    await page.goto('/courses?q=' + code);
    const card = page.locator('.catalog-card').filter({
      has: page.locator('.catalog-code', {
        hasText: new RegExp(`^${code}$`),
      }),
    });
    await expect(card).toBeVisible();
    await expect(card.locator('.technology-badge')).toHaveText([...names]);
    await expect(card.locator('.technology-tags')).toHaveCount(
      names.length ? 1 : 0,
    );
    await expect(
      card.locator(
        '.technology-tags a,.technology-tags button,[role="button"].technology-badge',
      ),
    ).toHaveCount(0);
    await expect(card.locator('.catalog-documents')).toContainText(
      'Chưa có tài liệu',
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (['IS216', 'CE119', 'NT118', 'CS114'].includes(code))
      await page.screenshot({
        path: `../docs/ui-ux/screenshots/technology-approved-${info.project.name}-${code}.png`,
        fullPage: true,
        style: '.skip-link{visibility:hidden!important}',
      });
  }
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});
