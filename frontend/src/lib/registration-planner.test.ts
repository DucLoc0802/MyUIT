import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  replaceSelection,
  creditEstimate,
  selectedSourceCredits,
  groupCourses,
  type PlannerSection,
} from './registration-planner.ts';
const row = (
  code: string,
  format = 'LT',
  theoryCode = '',
  credits = '3',
): PlannerSection => ({
  code,
  courseCode: 'SYN',
  name: 'Synthetic',
  format,
  theoryCode,
  credits,
  lecturer: 'Synthetic teacher',
  semester: '1',
  academicYear: '2026',
  startDate: '2026-09-01',
  endDate: '2026-12-31',
  weekInterval: 1,
  scheduleStatus: 'fixed',
  meetings: [],
  issues: [],
});

test('selected source credits sum rows once without treating LT/TH values as a verified course total', () => {
  const rows = [
    row('SYN.R11'),
    row('SYN.R11.1', 'HT1', 'SYN.R11', '1'),
    { ...row('OTHER.R11', 'LT', '', '2,5'), courseCode: 'OTHER' },
  ];
  const selected = ['SYN.R11', 'SYN.R11.1', 'OTHER.R11', 'SYN.R11'];
  assert.deepEqual(selectedSourceCredits(rows, selected), {
    total: 6.5,
    unknownClasses: 0,
  });
  assert.equal(creditEstimate(rows, selected.slice(0, 3)).unknown, true);
  assert.deepEqual(selectedSourceCredits(rows, []), {
    total: 0,
    unknownClasses: 0,
  });
});

test('selected source credits disclose missing, invalid and negative values and retain zero credits', () => {
  const rows = [
    row('ZERO', '', '', '0'),
    row('EMPTY', '', '', ''),
    row('INVALID', '', '', 'abc'),
    row('NEGATIVE', '', '', '-1'),
    row('DECIMAL', '', '', '0.1'),
    row('DECIMAL2', '', '', '0.2'),
  ];
  assert.deepEqual(
    selectedSourceCredits(rows, [...rows.map((s) => s.code), 'MISSING']),
    { total: 0.3, unknownClasses: 4 },
  );
});
test('alternative replacement drops only same component and explicitly linked practice; filtering never mutates draft', () => {
  const rows = [
    row('SYN.R11'),
    row('SYN.R12'),
    row('SYN.R11.1', 'HT1', 'SYN.R11', '1'),
    row('SYN.R13.1', 'HT2', 'SYN.R13', '1'),
  ];
  const draft = ['SYN.R11', 'SYN.R11.1', 'SYN.R13.1'];
  assert.deepEqual(replaceSelection(rows, draft, 'SYN.R12'), {
    codes: ['SYN.R13.1', 'SYN.R12'],
    removed: ['SYN.R11', 'SYN.R11.1'],
  });
  assert.deepEqual(replaceSelection(rows, draft, 'SYN.R11').codes, [
    'SYN.R11.1',
    'SYN.R13.1',
  ]);
  assert.equal(groupCourses(rows, 'teacher', 'HT1')[0]?.sections.length, 1);
  assert.deepEqual(draft, ['SYN.R11', 'SYN.R11.1', 'SYN.R13.1']);
});
test('LT/TH totals stay unknown without a verified credit model; source values are not double-counted', () => {
  const rows = [
    row('SYN.R11'),
    row('SYN.R12'),
    row('SYN.R11.1', 'HT1', 'SYN.R11', '1'),
  ];
  assert.deepEqual(creditEstimate(rows, ['SYN.R11', 'SYN.R12', 'SYN.R11.1']), {
    credits: 0,
    unknown: true,
  });
  rows.push({ ...row('OTHER', '', '', ''), courseCode: 'OTHER' });
  assert.equal(creditEstimate(rows, ['SYN.R11', 'OTHER']).unknown, true);
});
