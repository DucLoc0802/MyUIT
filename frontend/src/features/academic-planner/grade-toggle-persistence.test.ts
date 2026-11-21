import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyPlan,
  validatePlan,
  type PlanAttempt,
} from '../../domain/academic/semester-plan.rules.ts';
import { toggleGrade, gradeField } from './academic-grade-presentation.ts';
import { AcademicRepository } from '../../local-db/repositories/academic.repository.ts';
import { BackupService } from '../../lib/backup.ts';

test('grade modes and independent scores survive revisioned IndexedDB saves and JSON/TXT restore', async () => {
  const base: PlanAttempt = {
    id: 'score',
    courseCode: 'SYN',
    courseName: 'Synthetic',
    semester: 1,
    credits: 3,
    lectureCredits: null,
    practiceCredits: null,
    actual: null,
    expected: 8,
    kind: 'numeric',
    result: 'unknown',
    attemptType: 'initial',
    catalogCode: null,
    programId: null,
  };
  const attempts = [
    toggleGrade(base, null),
    toggleGrade({ ...base, id: 'empty', expected: null }, null),
    toggleGrade({ ...base, id: 'both', actual: 7, expected: 9 }, null),
    { ...base, id: 'legacy', actual: 6, expected: null },
  ];
  const plan = validatePlan({ ...emptyPlan(), attempts });
  const first = await AcademicRepository.saveAcademicPlan(plan, 0);
  assert.deepEqual(
    (await AcademicRepository.getAcademicPlan()).attempts,
    attempts,
  );
  await assert.rejects(AcademicRepository.saveAcademicPlan(plan, 0), /tab/);
  assert.equal(
    (await AcademicRepository.getAcademicPlan()).revision,
    first.revision,
  );
  const json = await BackupService.exportBackup();
  const txt = await BackupService.exportTxtBackup();
  for (const backup of [json, txt]) {
    assert.equal(BackupService.validateBackup(backup).valid, true);
    // Replace only the isolated test fixture before exercising real restore.
    await AcademicRepository.saveAcademicPlan({ ...plan, attempts: [base] });
    assert.equal((await BackupService.restoreBackup(backup)).success, true);
    const restored = await AcademicRepository.getAcademicPlan();
    assert.deepEqual(restored.attempts, attempts);
    const validated = validatePlan(restored);
    assert.equal(gradeField(validated.attempts[1]!, null), 'actual');
    assert.equal(gradeField(validated.attempts[2]!, null), 'expected');
    assert.equal(gradeField(validated.attempts[3]!, null), 'actual');
  }
});
