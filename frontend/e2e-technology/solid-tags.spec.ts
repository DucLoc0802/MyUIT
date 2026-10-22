import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mockThemeWorkspace } from '../e2e-theme/fixtures';
import {
  parseCatalog,
  publicCourse,
  searchCatalog,
} from '../src/domain/course-catalog/catalog.rules.ts';
import {
  prepareReview,
  mergeApproved,
  publicTechnologies,
  type Decision,
} from '../test-support/legacy/technology-review.ts';
import { technologyColors } from '../test-support/legacy/technology-taxonomy.ts';

// Isolated visual approvals ONLY. No owner decision or production publication is simulated.
const catalog = parseCatalog(
  JSON.parse(
    readFileSync(resolve('test-support/reference-data/course-catalog.json'), 'utf8'),
  ),
);
const review = prepareReview(
  JSON.parse(
    readFileSync(
      resolve(
        'test-support/reference-data/technology-review/sources/proposed-mapping.json',
      ),
      'utf8',
    ),
  ),
  readFileSync(
    resolve('test-support/reference-data/sources/course-summaries-2026-10-20.txt'),
    'utf8',
  ),
);
const selected = [
  'IS216',
  'CS116',
  'CE119',
  'NT118',
  'IE213',
  'CS511',
  'ACCT5123',
  'IS105',
];
const decisions: Decision[] = review.candidates
  .filter(
    (c) =>
      selected.includes(c.courseCode) &&
      ['PROPOSED_EXPLICIT'].includes(c.review_status) &&
      !c.issues.some((i) =>
        [
          'excerpt-not-in-course',
          'technology-not-explicit-in-excerpt',
          'non-explicit-evidence',
        ].includes(i),
      ),
  )
  .map((c, i) => ({
    candidateId: c.id,
    status: 'approved',
    reviewer: 'AUTOMATED_VISUAL_FIXTURE_NOT_OWNER_APPROVAL',
    reviewedAt: '2026-10-20T00:00:00+07:00',
    reason: 'Isolated browser fixture, never persisted or published',
    relevance:
      c.technology === 'Android'
        ? 'primary'
        : c.confidence === 'HIGH'
          ? 'emphasized'
          : 'example',
    priority: i,
    acknowledgedIssues: c.issues,
  }));
const fixture = mergeApproved(
  { version: 1, relationships: [] },
  review.candidates,
  decisions,
  catalog.courses.filter(
    (c): c is typeof c & { description: string } => c.description !== null,
  ),
).mapping;
test('solid tags: independent visual fixtures, all wrapping, source-based labels and zero-tag cards in both themes', async ({
  page,
}, info) => {
  const { writes } = await mockThemeWorkspace(page);
  await page.route(/\/api\/v1\/courses(?:\/|\?|$)/, async (route) => {
    const url = new URL(route.request().url()),
      path = url.pathname.replace('/api/v1/courses', '');
    const project = (c: ReturnType<typeof publicCourse>) => ({
      ...c,
      technologies: publicTechnologies(c.code, c.description, fixture),
    });
    let body: unknown;
    if (path === '/options')
      body = {
        programs: catalog.programs.map(
          ({ id, major, curriculumVersion, knowledgeGroups }) => ({
            id,
            major,
            curriculumVersion,
            knowledgeGroups,
          }),
        ),
        recommendedProgramId: null,
      };
    else if (path) {
      const c = catalog.courses.find(
        (c) => c.code === decodeURIComponent(path.slice(1)),
      );
      body = c ? project(publicCourse(c)) : {};
    } else {
      const result = searchCatalog(catalog, {
        q: url.searchParams.get('q') ?? '',
        page: Number(url.searchParams.get('page') ?? 1),
      });
      body = { ...result, items: result.items.map(project) };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/courses');
  const theme = info.project.name.startsWith('dark') ? 'dark' : 'light';
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  const snapshot = async (code: string) =>
    page.screenshot({
      path: `../docs/ui-ux/screenshots/technology-preview-${info.project.name}-${code}.png`,
      fullPage: true,
      style: '.skip-link{visibility:hidden!important}',
    });
  const search = async (code: string) => {
    await page.getByRole('searchbox').fill(code);
    await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
    await expect(page.locator('.catalog-code').first()).toHaveText(code);
    return page.locator('.catalog-card').first();
  };
  for (const [code, names] of [
    ['IS216', ['Java', 'SQL Server']],
    ['CS116', ['Python']],
    ['CE119', ['FPGA', 'Quartus', 'Assembly']],
    ['NT118', ['Android', 'Java', 'HTML', 'CSS', 'JavaScript']],
    ['IE213', ['PHP', 'ASP.NET', 'Node.js']],
    ['CS511', ['C#', '.NET']],
    ['IS105', ['Oracle Database']],
    ['ACCT5123', ['SAP']],
    ['CS114', []],
    ['ACCT3603', []],
    ['CS221', []],
  ] as const) {
    const card = await search(code);
    await expect(card.locator('.technology-badge')).toHaveText([...names]);
    await expect(card.locator('.technology-tags')).toHaveCount(
      names.length ? 1 : 0,
    );
    await expect(
      card.locator(
        '.technology-tags a,.technology-tags button,.technology-tags [tabindex]',
      ),
    ).toHaveCount(0);
    if (names.length) {
      const title = await card.locator('h2').boundingBox(),
        tags = await card.locator('.technology-tags').boundingBox(),
        metadata = await card.locator('.catalog-metadata').boundingBox();
      expect(tags!.y).toBeGreaterThanOrEqual(title!.y + title!.height);
      expect(metadata!.y).toBeGreaterThanOrEqual(tags!.y + tags!.height);
      const bounds = await card.boundingBox();
      for (const badge of await card.locator('.technology-badge').all()) {
        const text = await badge.innerText();
        const item = fixture.relationships.find(
          (r) =>
            r.candidate.courseCode === code && r.candidate.technology === text,
        )!;
        const colors = technologyColors(item.candidate.technologyId!);
        const expected =
          theme === 'dark' ? colors.darkBackground : colors.lightBackground;
        const actual = await badge.evaluate(
          (node) => getComputedStyle(node).backgroundColor,
        );
        const rgb = expected
          .slice(1)
          .match(/../g)!
          .map((v) => parseInt(v, 16));
        expect(actual).toBe(`rgb(${rgb.join(', ')})`);
        const box = await badge.boundingBox();
        expect(box!.x + box!.width).toBeLessThanOrEqual(
          bounds!.x + bounds!.width,
        );
      }
    }
    if (code === 'NT118' && (info.project.use.viewport?.width ?? 1440) < 600) {
      const originalViewport = page.viewportSize()!;
      await page.setViewportSize({ width: 320, height: 844 });
      const positions = await card
        .locator('.technology-badge')
        .evaluateAll((nodes) =>
          nodes.map((n) => n.getBoundingClientRect().top),
        );
      expect(new Set(positions).size).toBeGreaterThan(1);
      await page.setViewportSize(originalViewport);
    }
    await expect(card.locator('.catalog-documents')).toContainText(
      'Chưa có tài liệu',
    );
    if (
      [
        'IS216',
        'CS116',
        'CE119',
        'NT118',
        'CS114',
        'ACCT3603',
        'IE213',
        'CS511',
      ].includes(code)
    )
      await snapshot(code);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  const unknown = await search('ACCT3603');
  await expect(unknown).toContainText('Chưa có thông tin tín chỉ');
  await page.goto('/courses?q=ACCT5123');
  const expand = page.getByRole('button', { name: /Xem thêm/ });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expand.click();
  await expect(
    page.locator('.catalog-card').getByRole('button', { name: /Thu gọn/ }),
  ).toHaveAttribute('aria-expanded', 'true');
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});
