import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmationOptions } from './confirmation-options.ts';
import type { PlannerSection, SavedPlan } from './registration-planner.ts';
const row = (code: string, format = 'LT', theoryCode = ''): PlannerSection => ({
  code,
  courseCode: code.split('.')[0]!,
  name: 'Synthetic course',
  format,
  theoryCode,
  credits: '3',
  lecturer: '',
  semester: '1',
  academicYear: '2026',
  startDate: '2026-09-01',
  endDate: '2026-10-01',
  weekInterval: 1,
  scheduleStatus: format === 'HT2' ? 'lecturer_arranged' : 'fixed',
  meetings: [],
  issues: [],
});
const plan = (codes: string[], registeredCodes: string[] = []): SavedPlan => ({
  id: 'test',
  title: 'Draft',
  confirmed: false,
  source: 'imported',
  registeredCodes,
  sections: codes.map((code) => ({ code, title: code })),
});
const catalog = [
  row('PAIR.R11'),
  row('PAIR.R12'),
  row('PAIR.R11.1', 'HT1', 'PAIR.R11'),
  row('PAIR.R12.1', 'HT1', 'PAIR.R12'),
  row('PAIR.R11.2', 'HT2', 'PAIR.R11'),
  row('ONLY.R11'),
];
test('bulk candidates contain only saved complete groups, with LT/TH inseparable and lecture-only independent', () => {
  const groups = confirmationOptions(
    catalog,
    plan(['PAIR.R11', 'PAIR.R11.1', 'ONLY.R11']),
  );
  assert.deepEqual(
    groups.filter((g) => g.valid).map((g) => g.codes),
    [['PAIR.R11', 'PAIR.R11.1'], ['ONLY.R11']],
  );
  assert.equal(groups.flatMap((g) => g.codes).includes('PAIR.R12'), false);
  assert.equal(
    confirmationOptions(catalog, plan(['PAIR.R11', 'PAIR.R11.2']))[0]!.valid,
    true,
  );
});
test('incomplete, mismatched, duplicate and missing source groups stay visible and ineligible without adding classes', () => {
  for (const codes of [
    ['PAIR.R11'],
    ['PAIR.R11', 'PAIR.R12.1'],
    ['PAIR.R11', 'PAIR.R11.1', 'PAIR.R11.2'],
    ['PAIR.R11', 'PAIR.R11', 'PAIR.R11.1'],
    ['UNKNOWN.R11'],
  ]) {
    const groups = confirmationOptions(catalog, plan([...codes, 'ONLY.R11']));
    assert.equal(groups.find((g) => g.id === 'ONLY')!.valid, true);
    assert.ok(
      groups
        .filter((g) => g.id !== 'ONLY')
        .every((g) => !g.valid && g.issues.length),
    );
    assert.deepEqual(
      groups.flatMap((g) => g.codes),
      [...codes, 'ONLY.R11'],
    );
  }
});
test('already recorded groups remain locked, and needs-review source schedules are never bulk eligible', () => {
  const groups = confirmationOptions(
    catalog,
    plan(['PAIR.R11', 'PAIR.R11.1', 'ONLY.R11'], ['PAIR.R11', 'PAIR.R11.1']),
  );
  assert.equal(groups[0]!.recorded, true);
  assert.equal(groups[1]!.recorded, false);
  const review = {
    ...row('REVIEW.R11'),
    scheduleStatus: 'needs_review' as const,
    issues: ['Verify source times'],
  };
  assert.deepEqual(
    confirmationOptions([review], plan([review.code]))[0]!.issues,
    ['Verify source times'],
  );
});
