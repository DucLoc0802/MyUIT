import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AcademicRegistry,
  ProfileSelection,
  matchingPrograms,
  selectionFromProfile,
  semesterOptions,
  validateSelection,
} from '../src/academic/academic.rules';
import { profileRevision } from '../src/academic/academic-profile.service';
import {
  parseCatalog,
  publicCourse,
} from '../src/course-catalog/catalog.rules';
const registry = JSON.parse(
  readFileSync('data/academic-registry.json', 'utf8'),
) as AcademicRegistry;
const catalog = parseCatalog(
  JSON.parse(readFileSync('data/course-catalog.json', 'utf8')),
);
const today = '2026-10-19';
const selection = (
  change: Partial<ProfileSelection> = {},
): ProfileSelection => ({
  universityId: 'uit',
  majorId: 'information-systems',
  admissionYear: 2024,
  trainingModeId: 'regular',
  specializationId: '',
  programId: '',
  currentSemesterId: '',
  ...change,
});
test('semester choices honor October 2026 cohort bounds, upcoming terms and the September academic boundary', () => {
  const timeline = semesterOptions(2025, today);
  assert.equal(timeline.activeYear, 2);
  assert.equal(
    timeline.options.some((o) => o.id.startsWith('year-3')),
    false,
  );
  assert.equal(
    timeline.options.find((o) => o.id === 'year-2-term-1')!.state,
    'estimated-current',
  );
  assert.equal(
    timeline.options.find((o) => o.id === 'year-2-term-2')!.eligible,
    false,
  );
  assert.equal(semesterOptions(2025, '2026-09-06').activeYear, 1);
  assert.equal(semesterOptions(2025, '2026-09-07').activeYear, 2);
  assert.equal(
    semesterOptions(2025, '2026-01-10').options.find(
      (o) => o.state === 'estimated-current',
    )!.id,
    'year-1-term-1',
  );
  assert.equal(
    semesterOptions(2025, '2026-02-10').options.find(
      (o) => o.state === 'estimated-current',
    )!.id,
    'year-1-term-2',
  );
  assert.equal(semesterOptions(2019, today).activeYear, 8);
  assert.equal(semesterOptions(2026, '2026-08-01').options.length, 0);
});
test('profile validation rejects unsupported selector combinations and impossible semesters', () => {
  const bad = (change: Partial<ProfileSelection>) =>
    assert.throws(() =>
      validateSelection(selection(change), registry, today, null),
    );
  bad({ universityId: 'other' });
  bad({ majorId: 'invented' });
  bad({ trainingModeId: 'distance' });
  bad({ admissionYear: 2027 });
  bad({ specializationId: 'is-healthcare', majorId: 'software-engineering' });
  bad({ specializationId: 'is-management', admissionYear: 2025 });
  bad({
    programId: 'uit-is-2024-healthcare',
    specializationId: 'is-management',
  });
  bad({ admissionYear: 2025, currentSemesterId: 'year-3-term-1' });
  bad({ admissionYear: 2025, currentSemesterId: 'year-2-term-2' });
});
test('program resolution isolates common, management, healthcare and admission cohorts without fallback', () => {
  assert.equal(
    validateSelection(selection(), registry, today, null)!.id,
    'uit-is-2024-common',
  );
  assert.equal(
    validateSelection(
      selection({ specializationId: 'is-management' }),
      registry,
      today,
      null,
    )!.id,
    'uit-is-2024-management',
  );
  assert.equal(
    validateSelection(
      selection({ specializationId: 'is-healthcare' }),
      registry,
      today,
      null,
    )!.id,
    'uit-is-2024-healthcare',
  );
  assert.equal(
    matchingPrograms(registry, selection({ admissionYear: 2025 })).length,
    0,
  );
  const duplicate = {
    ...registry,
    programs: [
      ...registry.programs,
      { ...registry.programs[0]!, id: 'another-version' },
    ],
  };
  assert.throws(
    () => validateSelection(selection(), duplicate, today, null),
    /nhiều chương trình/,
  );
});
test('legacy mapping is read-only, preserves old years and never treats training mode as a curriculum', () => {
  const legacy = {
    university: 'UIT',
    major: 'Hệ thống thông tin',
    admissionYear: 2019,
    curriculumVersion: 'Chính quy',
    currentSemester: 'Kỳ tự nhập',
  };
  const before = JSON.stringify(legacy),
    mapped = selectionFromProfile(legacy, registry, today);
  assert.equal(mapped.majorId, 'information-systems');
  assert.equal(mapped.admissionYear, 2019);
  assert.equal(mapped.programId, '');
  assert.equal(mapped.currentSemesterId, '');
  assert.equal(validateSelection(mapped, registry, today, legacy), null);
  assert.throws(() => validateSelection(mapped, registry, today, null));
  assert.equal(JSON.stringify(legacy), before);
  assert.equal(
    selectionFromProfile(
      { ...legacy, university: 'Unknown school' },
      registry,
      today,
    ).universityId,
    '',
  );
});
test('reviewed course membership isolates compulsory branches and keeps electives/alternatives explicit', () => {
  const before = JSON.stringify(catalog);
  const has = (part: string, code: string) =>
    catalog.courses.some(
      (c) =>
        c.code === code &&
        c.classifications.some((v) => v.programId === `uit-is-2024-${part}`),
    );
  assert.equal(has('management', 'IS336'), true);
  assert.equal(has('management', 'IS344'), false);
  assert.equal(has('healthcare', 'IS344'), true);
  assert.equal(has('healthcare', 'IS336'), false);
  assert.equal(has('common', 'IS336'), false);
  assert.equal(has('common', 'IS344'), false);
  const web = catalog.courses.find((c) => c.code === 'IS207')!;
  assert.equal(web.credits, 4);
  assert.equal(
    web.classifications.find((v) => v.programId === 'uit-is-2024-management')!
      .recommendedSemester,
    5,
  );
  assert.equal(
    catalog.courses.find((c) => c.code === 'IS401')!.classifications[0]!
      .requirementType,
    'optional',
  );
  assert.equal(
    catalog.courses.find((c) => c.code === 'IS354')!.classifications[0]!
      .requirementType,
    'elective',
  );
  assert.equal(
    catalog.courses.every((c) => c.requirements.length === 0),
    true,
  );
  assert.equal(
    JSON.stringify(publicCourse(web)).includes('sourceReference'),
    false,
  );
  assert.equal(JSON.stringify(catalog), before);
});
test('profile revisions ignore PostgreSQL JSONB key ordering while detecting data changes', () => {
  assert.equal(
    profileRevision({ a: 1, b: { x: 2, y: 3 } }),
    profileRevision({ b: { y: 3, x: 2 }, a: 1 }),
  );
  assert.notEqual(profileRevision({ a: 1 }), profileRevision({ a: 2 }));
});
