import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { teachingPlans } from './teaching-plans.ts';
import {
  applyTeaching,
  resolveTeaching,
  chooseTeachingOption,
  assignTeachingSlot,
  validateTeachingDataset,
  previousTeachingSelection,
} from '../domain/academic/teaching-plan.rules.ts';
import {
  emptyPlan,
  validatePlan,
  calculatePlan,
} from '../domain/academic/semester-plan.rules.ts';
import { AcademicRepository } from '../local-db/repositories/academic.repository.ts';
import { LocalDatabase } from '../local-db/database.ts';
import { BackupService } from './backup.ts';

beforeEach(async () => {
  await LocalDatabase.clearAll();
});
test('legacy program IDs restore all twelve selections without generating or writing academic data', async () => {
  const registry = JSON.parse(
    readFileSync(
      new URL('../static-data/academic-registry.json', import.meta.url),
      'utf8',
    ),
  ) as { majors: { id: string }[] };
  const selections = registry.majors.map((m) =>
    previousTeachingSelection(teachingPlans, {
      curriculumId: m.id,
      specializationId: null,
    }),
  );
  assert.equal(selections.filter(Boolean).length, 12);
  assert.equal(new Set(selections.map((s) => s!.programId)).size, 12);
  assert.equal(
    selections.find((s) => s?.programId === 'he-thong-thong-tin')!
      .specializationId,
    '',
  );
  assert.deepEqual((await AcademicRepository.getAcademicPlan()).attempts, []);
});
test('source counts, issue references, and updated versions match supplied report', () => {
  const json = JSON.parse(
    readFileSync(
      new URL('../static-data/teaching-plans.json', import.meta.url),
      'utf8',
    ),
  );
  assert.deepEqual(json, teachingPlans);
  const curricula = JSON.parse(
    readFileSync(
      new URL('../static-data/curricula-index.json', import.meta.url),
      'utf8',
    ),
  ) as { id: string }[];
  assert.deepEqual(
    teachingPlans.programs.map((p) => p.id).sort(),
    curricula.map((p) => p.id).sort(),
  );
  assert.equal(validateTeachingDataset(teachingPlans), teachingPlans);
  assert.deepEqual(teachingPlans.counts, {
    programs: 12,
    semesters: 98,
    courses: 375,
    graduationCourses: 29,
    special: 38,
    electiveSlots: 60,
    chooseOne: 15,
    graduationChoices: 13,
    issues: 26,
  });
  assert.equal(
    teachingPlans.issues.filter((i) => i.severity === 'REVIEW').length,
    17,
  );
  assert.equal(
    teachingPlans.programs.find((p) => p.id === 'thiet-ke-vi-mach')?.sourceId,
    'Pasted markdown(9).md',
  );
  assert.match(
    teachingPlans.programs.find((p) => p.id.startsWith('mang-may'))!.sourceId,
    /2026-10-23/,
  );
  const corrupt = structuredClone(teachingPlans);
  corrupt.programs[0]!.semesters[0]!.entries[0]!.code = 'XX***';
  assert.throws(() => validateTeachingDataset(corrupt));
});
for (const program of teachingPlans.programs) {
  test(`${program.id}: generation, exact semester placement, blank grades, persistence, no duplicates`, async () => {
    const branch = program.id === 'he-thong-thong-tin' ? 'is-management' : '';
    const plan = applyTeaching(teachingPlans, emptyPlan(), program.id, branch);
    const { semesters } = resolveTeaching(teachingPlans, program.id, branch);
    assert.ok(plan.attempts.length > 0);
    assert.equal(
      plan.semesterCount,
      Math.max(...semesters.map((s) => s.number)),
    );
    for (const a of plan.attempts) {
      assert.equal(a.actual, null);
      assert.equal(a.expected, null);
      assert.equal(a.result, 'unknown');
      const semester = semesters.find((s) => s.number === a.semester)!;
      assert.ok(
        semester.entries.some(
          (e) => e.id === a.teachingOrigin?.entryId && e.autoGenerate,
        ),
      );
    }
    assert.deepEqual(
      applyTeaching(teachingPlans, plan, program.id, branch),
      plan,
    );
    await AcademicRepository.saveAcademicPlan(plan, 0);
    const loaded = await AcademicRepository.getAcademicPlan();
    assert.deepEqual(validatePlan(loaded), plan);
    assert.equal(calculatePlan(plan).actual.generalAverage, null);
    assert.ok(
      plan.attempts
        .filter((a) => a.teachingOrigin?.special)
        .every((a) => a.kind === 'conditional'),
    );
  });
}
test('IS requires explicit branch and keeps later semesters independent', () => {
  assert.throws(() =>
    applyTeaching(teachingPlans, emptyPlan(), 'he-thong-thong-tin'),
  );
  const management = applyTeaching(
    teachingPlans,
    emptyPlan(),
    'he-thong-thong-tin',
    'is-management',
  );
  const healthcare = applyTeaching(
    teachingPlans,
    emptyPlan(),
    'he-thong-thong-tin',
    'is-healthcare',
  );
  assert.deepEqual(
    management.attempts.filter((a) => a.semester <= 3).map((a) => a.courseCode),
    healthcare.attempts.filter((a) => a.semester <= 3).map((a) => a.courseCode),
  );
  assert.ok(management.attempts.some((a) => a.courseCode === 'IS210'));
  assert.ok(!healthcare.attempts.some((a) => a.courseCode === 'IS210'));
  assert.ok(healthcare.attempts.some((a) => a.courseCode === 'IS349'));
});
test('merge preserves grades, IDs, manual modifications, target and extra semesters; static source unchanged', () => {
  const before = JSON.stringify(teachingPlans);
  const plan = applyTeaching(teachingPlans, emptyPlan(), 'khoa-hoc-may-tinh');
  plan.attempts[0] = {
    ...plan.attempts[0]!,
    actual: 8.5,
    semester: 9,
    courseName: 'Personal edit',
  };
  plan.semesterCount = 10;
  plan.target = 8;
  const merged = applyTeaching(teachingPlans, plan, 'ky-thuat-phan-mem');
  assert.deepEqual(merged.attempts[0], plan.attempts[0]);
  assert.equal(merged.target, 8);
  assert.equal(merged.semesterCount, 10);
  assert.equal(JSON.stringify(teachingPlans), before);
});
test('elective slots never become courses; explicit personal mapping preserves GPA', () => {
  const plan = applyTeaching(teachingPlans, emptyPlan(), 'khoa-hoc-may-tinh');
  const slot = resolveTeaching(
    teachingPlans,
    'khoa-hoc-may-tinh',
  ).semesters[3]!.entries.find((e) => e.type === 'elective_slot')!;
  assert.ok(!plan.attempts.some((a) => a.teachingOrigin?.entryId === slot.id));
  const course = plan.attempts.find(
    (a) => a.semester === 4 && a.kind === 'numeric',
  )!;
  const chosen = assignTeachingSlot(teachingPlans, plan, slot.id, course.id);
  assert.deepEqual(calculatePlan(chosen), calculatePlan(plan));
  assert.equal(chosen.teaching!.choices[slot.id]![0], course.id);
});
test('choose-one and graduation alternatives remain unselected and can only be selected once', () => {
  let plan = applyTeaching(teachingPlans, emptyPlan(), 'an-toan-thong-tin');
  const semesters = resolveTeaching(
    teachingPlans,
    'an-toan-thong-tin',
  ).semesters;
  const english = semesters[0]!.entries.find((e) => e.type === 'choose_one')!;
  assert.ok(!plan.attempts.some((a) => /PET|IEL/.test(a.courseCode)));
  plan = chooseTeachingOption(teachingPlans, plan, english.id, '1');
  assert.ok(plan.attempts.some((a) => a.courseCode === 'PET01'));
  assert.ok(!plan.attempts.some((a) => a.courseCode === 'IEL01'));
  assert.throws(() =>
    chooseTeachingOption(teachingPlans, plan, english.id, '2'),
  );
  const graduation = semesters
    .at(-1)!
    .entries.find((e) => e.type === 'graduation_choice')!;
  assert.ok(!plan.attempts.some((a) => /NT50[568]/.test(a.courseCode)));
  assert.throws(() =>
    chooseTeachingOption(teachingPlans, plan, graduation.id, '3'),
  );
  plan = chooseTeachingOption(teachingPlans, plan, graduation.id, '1');
  assert.equal(
    plan.attempts.filter((a) => /NT50[568]/.test(a.courseCode)).length,
    1,
  );
  assert.throws(() =>
    chooseTeachingOption(teachingPlans, plan, graduation.id, '2'),
  );
});
test('disputed portions stay pending; source credit and LT/TH conflicts are preserved', () => {
  const ecommerce = applyTeaching(
    teachingPlans,
    emptyPlan(),
    'thuong-mai-dien-tu',
  );
  assert.ok(!ecommerce.attempts.some((a) => a.semester >= 7));
  const ic = applyTeaching(teachingPlans, emptyPlan(), 'thiet-ke-vi-mach');
  assert.ok(!ic.attempts.some((a) => a.courseCode === 'CE502'));
  const network = applyTeaching(
    teachingPlans,
    emptyPlan(),
    'mang-may-tinh-va-truyen-thong-du-lieu',
  );
  const english = network.attempts.find((a) => a.courseCode === 'ENG02')!;
  assert.equal(english.credits, 4);
  assert.equal(english.lectureCredits, null);
  const sourceEnglish = resolveTeaching(
    teachingPlans,
    'mang-may-tinh-va-truyen-thong-du-lieu',
  ).semesters[1]!.entries.find((e) => e.code === 'ENG02')!;
  assert.equal(sourceEnglish.theory, 3);
  assert.ok(sourceEnglish.reviewIssueIds.includes('DQ-014'));
  assert.equal(
    resolveTeaching(teachingPlans, 'ky-thuat-phan-mem').semesters[1]!
      .statedTotalCredits,
    19,
  );
  const ds = resolveTeaching(teachingPlans, 'khoa-hoc-du-lieu').semesters[4]!;
  assert.equal(ds.statedTotalCredits, null);
  assert.ok(
    ds.entries.some((e) => e.type === 'elective_slot' && e.credits === null),
  );
});
test('JSON and TXT restore preserve branch, choices, personal edits, grades and source identity', async () => {
  let plan = applyTeaching(
    teachingPlans,
    emptyPlan(),
    'he-thong-thong-tin',
    'is-healthcare',
  );
  plan.attempts[0] = {
    ...plan.attempts[0]!,
    actual: 9,
    semester: 2,
    courseName: 'Personal course',
  };
  const slot = resolveTeaching(
    teachingPlans,
    'he-thong-thong-tin',
    'is-healthcare',
  ).semesters[6]!.entries.find((e) => e.type === 'elective_slot')!;
  plan = assignTeachingSlot(
    teachingPlans,
    plan,
    slot.id,
    plan.attempts.find((a) => a.semester === 7)!.id,
  );
  await AcademicRepository.saveAcademicPlan(plan, 0);
  for (const raw of [
    await BackupService.exportBackup(),
    await BackupService.exportTxtBackup(),
  ]) {
    const json = raw.startsWith('MYUIT-BACKUP-V1:')
      ? BackupService.decodeTxtBackup(raw)
      : raw;
    const checked = BackupService.validateBackup(json);
    assert.equal(checked.valid, true, checked.errors.join(';'));
    await BackupService.restoreBackup(checked.payload!);
    assert.deepEqual(
      validatePlan(await AcademicRepository.getAcademicPlan()),
      plan,
    );
  }
});
test('stale academic revision rejects program update without changing committed data', async () => {
  const plan = applyTeaching(teachingPlans, emptyPlan(), 'khoa-hoc-may-tinh');
  await AcademicRepository.saveAcademicPlan(plan, 0);
  await assert.rejects(
    AcademicRepository.saveAcademicPlan(
      applyTeaching(teachingPlans, plan, 'ky-thuat-phan-mem'),
      0,
    ),
  );
  assert.deepEqual(
    validatePlan(await AcademicRepository.getAcademicPlan()),
    plan,
  );
});
