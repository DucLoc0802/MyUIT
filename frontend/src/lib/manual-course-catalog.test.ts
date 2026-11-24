import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  buildAcademicCatalog,
  searchAcademicCatalog,
  catalogAttempt,
} from '../domain/academic/manual-catalog.rules.ts';
import {
  calculatePlan,
  validatePlan,
  emptyPlan,
} from '../domain/academic/semester-plan.rules.ts';
import { LocalDatabase } from '../local-db/database.ts';
import { AcademicRepository } from '../local-db/repositories/academic.repository.ts';
import { BackupService } from './backup.ts';
import type { CatalogDataset } from '../domain/course-catalog/catalog.rules.ts';
import type { TeachingDataset } from '../domain/academic/teaching-plan.types.ts';
import type { NormalizedCurriculum } from '../domain/curricula/curriculum.rules.ts';
const read = (path: string) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const catalog = read('../static-data/course-catalog.json') as CatalogDataset;
const teaching = read('../static-data/teaching-plans.json') as TeachingDataset;
const curricula = readdirSync(
  new URL('../static-data/curricula/', import.meta.url),
).map((f) => read(`../static-data/curricula/${f}`)) as NormalizedCurriculum[];
const courses = buildAcademicCatalog(catalog, teaching, curricula);
beforeEach(async () => {
  await LocalDatabase.clearAll();
});
test('manual catalog includes every catalog identity and real codes from every major, options and old references without duplicates', () => {
  assert.equal(new Set(courses.map((c) => c.code)).size, courses.length);
  for (const c of catalog.courses)
    assert.ok(
      courses.some((row) => row.code === c.code),
      c.code,
    );
  for (const code of [
    'IS216',
    'IT001',
    'CS114',
    'CE124',
    'PET01',
    'IEL01',
    'MM012',
    'NT547',
    'SE507',
    'AI001',
  ])
    assert.ok(
      courses.some((c) => c.code === code),
      code,
    );
  assert.equal(courses.filter((c) => c.code === 'IT001').length, 1);
  assert.ok(courses.length > catalog.courses.length);
  assert.ok(!courses.some((c) => c.code.includes('*') || c.code === '—'));
});
test('search normalizes Vietnamese accents, case, whitespace and ranks exact then prefix code matches', () => {
  assert.equal(searchAcademicCatalog(courses, ' is216 ')[0]!.code, 'IS216');
  assert.equal(searchAcademicCatalog(courses, 'I T 0 0 1')[0]!.code, 'IT001');
  assert.deepEqual(
    searchAcademicCatalog(courses, 'lập   trình').map((c) => c.code),
    searchAcademicCatalog(courses, 'lap trinh').map((c) => c.code),
  );
  assert.ok(
    searchAcademicCatalog(courses, 'dai so').some((c) => c.code === 'MA003'),
  );
  assert.ok(
    searchAcademicCatalog(courses, 'CS11')
      .slice(0, 3)
      .every((c) => c.code.startsWith('CS11')),
  );
  assert.deepEqual(
    searchAcademicCatalog(courses, 'not-a-real-course-name'),
    [],
  );
});
test('catalog metadata has precedence and conflicting source credits require an explicit personal decision', () => {
  const mixed = structuredClone(teaching);
  const row = mixed.programs[0]!.semesters[0]!.entries.find(
    (e) => e.code === 'IT001',
  )!;
  row.credits = 7;
  row.label = 'Conflicting source label';
  const course = buildAcademicCatalog(catalog, mixed, curricula).find(
    (c) => c.code === 'IT001',
  )!;
  assert.equal(
    course.name,
    catalog.courses.find((c) => c.code === 'IT001')!.name,
  );
  assert.equal(course.credits, 4);
  assert.ok(course.creditValues.includes(7));
  assert.throws(() => catalogAttempt(course, 1));
  assert.equal(catalogAttempt(course, 1, 4).credits, 4);
  assert.equal(row.credits, 7);
});
test('intentional repeated attempts retain separate IDs and the existing highest-grade simulation counts credits once', () => {
  const c = courses.find((c) => c.code === 'IT001')!;
  const first = { ...catalogAttempt(c, 1, 4), actual: 6 };
  const second = {
    ...catalogAttempt(c, 2, 4),
    actual: 9,
    attemptType: 'improvement' as const,
  };
  assert.notEqual(first.id, second.id);
  const result = calculatePlan(
    validatePlan({ ...emptyPlan(), attempts: [first, second] }),
  );
  assert.equal(result.actual.cumulativeAverage, 9);
  assert.equal(result.actual.earnedCredits, 4);
});
test('uncoded manual courses remain distinct and unknown credits preserve grades while excluding them from GPA', async () => {
  const first = {
    ...catalogAttempt(
      courses.find((c) => c.code === 'IT001')!,
      1,
      4,
    ),
    catalogCode: null,
    courseCode: '',
    courseName: 'Personal unnamed-code course',
    actual: 6,
  };
  const second = {
    ...first,
    id: crypto.randomUUID(),
    courseName: 'Another personal course',
    actual: 9,
  };
  const known = validatePlan({ ...emptyPlan(), attempts: [first, second] });
  assert.equal(calculatePlan(known).actual.earnedCredits, 8);
  const unknown = validatePlan({
    ...known,
    attempts: [{ ...first, credits: 0, creditsUnknown: true }, second],
  });
  assert.equal(unknown.attempts[0]!.actual, 6);
  assert.equal(calculatePlan(unknown).actual.cumulativeAverage, 9);
  await AcademicRepository.saveAcademicPlan(unknown, 0);
  for (const raw of [
    await BackupService.exportBackup(),
    BackupService.decodeTxtBackup(await BackupService.exportTxtBackup()),
  ]) {
    const backup = BackupService.validateBackup(raw);
    assert.equal(backup.valid, true, backup.errors.join(';'));
    await BackupService.restoreBackup(backup.payload!);
    assert.deepEqual(
      validatePlan(await AcademicRepository.getAcademicPlan()),
      unknown,
    );
  }
});
test('unknown credits with a GPA target cannot divide by zero or claim target completion', () => {
  const first = {
    ...catalogAttempt(
      courses.find((c) => c.code === 'IT001')!,
      1,
      4,
    ),
    actual: 6,
  };
  const pending = {
    ...first,
    id: crypto.randomUUID(),
    courseCode: '',
    catalogCode: null,
    credits: 0,
    creditsUnknown: true,
    actual: null,
  };
  const calculation = calculatePlan(
    validatePlan({ ...emptyPlan(), target: 8, attempts: [first, pending] }),
  );
  assert.equal(calculation.requiredAverage, null);
  assert.equal(calculation.targetReached, null);
  assert.equal(calculation.incomplete, true);
  assert.equal(calculation.actual.cumulativeAverage, 6);
});
