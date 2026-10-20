import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  prepareReview,
  parseDecisions,
  mergeApproved,
  publicTechnologies,
  validateApproved,
  reviewIssues,
  type Candidate,
  type Decision,
  type ApprovedMapping,
} from '../src/course-catalog/technology-review';
import {
  technologies,
  resolveTechnology,
  technologyColors,
  contrastRatio,
} from '../src/course-catalog/technology-taxonomy';
import { auditProposedPalette } from '../src/course-catalog/technology-palette-audit';
import { CatalogService } from '../src/course-catalog/catalog.service';
import { catalogFixture } from './catalog.fixture';

const root = resolve(__dirname, '../../data');
const source = readFileSync(
  join(root, 'sources/course-summaries-2026-10-20.txt'),
  'utf8',
);
const mapping = JSON.parse(
  readFileSync(
    join(root, 'technology-review/sources/proposed-mapping.json'),
    'utf8',
  ),
) as unknown;
const review = prepareReview(mapping, source);
const empty: ApprovedMapping = { version: 1, relationships: [] };
const decision = (
  candidate: Candidate,
  extra: Partial<Decision> = {},
): Decision => ({
  candidateId: candidate.id,
  status: 'approved',
  reviewer: 'Synthetic test reviewer; not owner approval',
  reviewedAt: '2026-10-20T00:00:00+07:00',
  reason: 'Synthetic fixture only',
  relevance: 'primary',
  priority: 0,
  acknowledgedIssues: [],
  ...extra,
});
const find = (code: string, technology: string) =>
  review.candidates.find(
    (c) => c.courseCode === code && c.technology === technology,
  )!;
const catalog = JSON.parse(
  readFileSync(join(root, 'course-catalog.json'), 'utf8'),
) as { courses: { code: string; description: string | null }[] };
const courses = catalog.courses.filter(
  (c): c is { code: string; description: string } => c.description !== null,
);

test('actual proposal counts and 45 canonical technologies are validated; two false verbatim claims stay unresolved', () => {
  assert.equal(review.report.records, 401);
  assert.equal(review.report.uniqueCourseCodes, 401);
  assert.equal(review.report.coursesWithCandidates, 69);
  assert.equal(review.report.proposedCourses, 62);
  assert.equal(review.report.reviewOnlyCourses, 7);
  assert.equal(review.report.emptyCourses, 332);
  assert.equal(review.report.relationships, 123);
  assert.equal(review.report.explicitHighProposed, 69);
  assert.equal(review.report.explicitMediumProposed, 41);
  assert.equal(review.report.needsReview, 13);
  assert.equal(review.report.unknownTechnologies.length, 0);
  assert.deepEqual(
    review.report.unverifiableExcerpts.map((c) => c.courseCode),
    ['CE421', 'CE434'],
  );
  assert.equal(
    review.candidates.filter(
      (c) =>
        c.confidence === 'HIGH' &&
        c.review_status === 'PROPOSED_EXPLICIT' &&
        !c.issues.length,
    ).length,
    68,
  );
  assert.deepEqual(
    review.candidates.filter((c) => c.courseCode === 'CS114'),
    [],
  );
  assert.ok(
    find('IS216', 'SQL Server').issues.includes(
      'alternative-technology-in-source',
    ),
  );
});
test('aliases preserve distinct technologies and taxonomy categories; missing palette names have calculated solid colors', () => {
  assert.equal(resolveTechnology('Node JS')!.id, 'nodejs');
  assert.equal(resolveTechnology('MS SQL Server')!.id, 'sql-server');
  assert.notEqual(
    resolveTechnology('Java')!.id,
    resolveTechnology('JavaScript')!.id,
  );
  for (const [a, b] of [
    ['C', 'C++'],
    ['Spring', 'Spring Boot'],
    ['SQL', 'SQL Server'],
    ['.NET', 'ASP.NET'],
    ['React', 'React Native'],
  ])
    assert.notEqual(resolveTechnology(a!)!.id, resolveTechnology(b!)!.id);
  assert.equal(resolveTechnology('HTML')!.category, 'markup-style');
  assert.equal(resolveTechnology('Node.js')!.category, 'runtime');
  assert.equal(resolveTechnology('Ajax')!.category, 'technique');
  assert.equal(
    new Set(technologies.map((t) => t.id)).size,
    technologies.length,
  );
  for (const t of technologies) {
    const colors = technologyColors(t.id);
    assert.ok(
      contrastRatio(colors.lightBackground, colors.lightForeground) >= 4.5,
      t.name,
    );
    assert.ok(
      contrastRatio(colors.darkBackground, colors.darkForeground) >= 4.5,
      t.name,
    );
  }
  assert.deepEqual(
    technologyColors('future-unknown'),
    technologyColors('another-unknown'),
  );
  const audit = auditProposedPalette(
    JSON.parse(
      readFileSync(
        join(root, 'technology-review/sources/proposed-palette.json'),
        'utf8',
      ),
    ),
    review.candidates.map((c) => c.technology),
  );
  assert.equal(audit.proposedEntries, 41);
  assert.deepEqual(audit.missingProposedEntries, [
    'Ajax',
    'Cisco',
    'Prolog',
    'React Native',
  ]);
  assert.equal(audit.allFinalSolidTextPass, true);
});
test('evidence uses NFC only, rejects extrapolation and keeps ambiguous combined/alternative tools reviewable', () => {
  const java = find('IS216', 'Java');
  assert.ok(
    !reviewIssues(
      java,
      courses.find((c) => c.code === 'IS216')!.description.normalize('NFD'),
    ).includes('excerpt-not-in-course'),
  );
  for (const [code, name] of [
    ['ACCT5123', 'Odoo'],
    ['IE104', 'HTML'],
    ['IE405', 'Hadoop'],
    ['NT109', 'Java'],
    ['NT208', 'JavaScript'],
    ['SE320', 'DirectX'],
  ])
    assert.ok(
      find(code!, name!).issues.includes('technology-not-explicit-in-excerpt'),
    );
  assert.ok(find('CE224', 'C').issues.includes('combined-c-cpp'));
  assert.ok(
    !find('CE337', 'FPGA').issues.includes(
      'technology-not-explicit-in-excerpt',
    ),
  );
  assert.deepEqual(
    reviewIssues({ ...java, evidence_excerpt: 'JavaScript' }, 'JavaScript'),
    ['technology-not-explicit-in-excerpt'],
  );
});
test('HIGH confidence is never approval; explicit decisions publish only verified facts and preserve all source data', () => {
  const before = JSON.stringify(courses),
    java = find('IS216', 'Java');
  assert.equal(
    mergeApproved(empty, review.candidates, [], courses).mapping.relationships
      .length,
    0,
  );
  const first = mergeApproved(
    empty,
    review.candidates,
    [decision(java)],
    courses,
  );
  assert.equal(first.report.inserted, 1);
  assert.equal(first.report.conflicts.length, 0);
  const repeated = mergeApproved(
    first.mapping,
    review.candidates,
    [decision(java)],
    courses,
  );
  assert.equal(repeated.report.inserted, 0);
  assert.equal(repeated.report.unchanged, 1);
  assert.deepEqual(repeated.mapping, first.mapping);
  assert.equal(JSON.stringify(courses), before);
  const description = courses.find((c) => c.code === 'IS216')!.description;
  assert.deepEqual(publicTechnologies('IS216', description, first.mapping), [
    { id: 'java', name: 'Java' },
  ]);
  assert.deepEqual(
    publicTechnologies('IS216', description + ' Changed', first.mapping),
    [],
  );
  assert.deepEqual(
    publicTechnologies(
      'CS114',
      courses.find((c) => c.code === 'CS114')!.description,
      first.mapping,
    ),
    [],
  );
  const medium = find('IE213', 'Node.js');
  assert.ok(
    mergeApproved(empty, review.candidates, [decision(medium)], courses).report
      .conflicts.length,
  );
  assert.equal(
    mergeApproved(
      empty,
      review.candidates,
      [
        decision(medium, {
          acknowledgedIssues: medium.issues,
          relevance: 'example',
        }),
      ],
      courses,
    ).report.inserted,
    1,
  );
  const invalid = find('CE421', 'FPGA');
  assert.ok(
    mergeApproved(
      empty,
      review.candidates,
      [decision(invalid, { acknowledgedIssues: invalid.issues })],
      courses,
    ).report.conflicts.length,
  );
});
test('publication rejects duplicates, malformed decisions and stale replacement; explicit rejection revokes', () => {
  const java = find('IS216', 'Java'),
    d = decision(java);
  assert.throws(() => parseDecisions([d, d]), /Duplicate/);
  assert.throws(
    () => parseDecisions([{ ...d, reviewedAt: '2026-10-20' }]),
    /timezone/,
  );
  const approved = mergeApproved(
    empty,
    review.candidates,
    [d],
    courses,
  ).mapping;
  assert.throws(
    () =>
      validateApproved({
        version: 1,
        relationships: [...approved.relationships, ...approved.relationships],
      }),
    /Duplicate/,
  );
  assert.throws(
    () =>
      validateApproved({
        version: 1,
        relationships: [
          {
            ...approved.relationships[0],
            decision: { ...d, status: 'pending' },
          },
        ],
      }),
    /Unapproved/,
  );
  const revoked = mergeApproved(
    approved,
    review.candidates,
    [decision(java, { status: 'rejected' })],
    courses,
  );
  assert.equal(revoked.report.revoked, 1);
  assert.equal(revoked.mapping.relationships.length, 0);
  const changed = { ...java, id: 'a'.repeat(64) };
  assert.ok(
    mergeApproved(approved, [changed], [decision(changed)], courses).report
      .conflicts.length,
  );
});
test('service projections expose approved labels only; malformed optional file cannot hide catalog summaries', () => {
  const directory = mkdtempSync(join(tmpdir(), 'myuit-technology-'));
  const previous = [
    process.env.COURSE_CATALOG_FILE,
    process.env.COURSE_TECHNOLOGIES_FILE,
  ];
  try {
    const data = catalogFixture();
    const java = find('IS216', 'Java'),
      description = courses.find((c) => c.code === 'IS216')!.description;
    data.courses[0]!.code = 'IS216';
    data.courses[0]!.description = description;
    data.courses[0]!.requirements = [];
    process.env.COURSE_CATALOG_FILE = join(directory, 'catalog.json');
    process.env.COURSE_TECHNOLOGIES_FILE = join(directory, 'approved.json');
    writeFileSync(process.env.COURSE_CATALOG_FILE, JSON.stringify(data));
    writeFileSync(
      process.env.COURSE_TECHNOLOGIES_FILE,
      JSON.stringify(
        mergeApproved(empty, review.candidates, [decision(java)], courses)
          .mapping,
      ),
    );
    const service = new CatalogService();
    assert.deepEqual(service.detail('IS216').technologies, [
      { id: 'java', name: 'Java' },
    ]);
    const payload = JSON.stringify(service.search({ q: 'IS216' }));
    assert.equal(payload.includes('evidence_excerpt'), false);
    assert.equal(payload.includes('reviewer'), false);
    writeFileSync(process.env.COURSE_TECHNOLOGIES_FILE, 'broken');
    assert.deepEqual(new CatalogService().detail('IS216').technologies, []);
  } finally {
    rmSync(directory, { recursive: true, force: true });
    for (const [i, key] of [
      'COURSE_CATALOG_FILE',
      'COURSE_TECHNOLOGIES_FILE',
    ].entries()) {
      if (previous[i] === undefined) delete process.env[key];
      else process.env[key] = previous[i];
    }
  }
});
