import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  annotateSections,
  parseClassCode,
  selectionValidation,
  type GroupSection,
} from '../src/timetable/section-groups';
const row = (
  code: string,
  format = 'LT',
  theoryCode = '',
  courseCode = 'SYN',
): GroupSection => ({
  code,
  format,
  courseCode,
  theoryCode,
  credits: format === 'LT' ? '3' : '1',
});
const catalog = [
  row('SYN.R11'),
  row('SYN.R12'),
  row('SYN.R110'),
  row('SYN.R11.1', 'HT1', 'SYN.R11'),
  row('SYN.R11.2', 'HT2', 'SYN.R11'),
  row('SYN.R12.1', 'HT1', 'SYN.R12'),
  row('SYN.R110.1', 'HT1', 'SYN.R110'),
];
test('source grammar preserves exact course/parent/track identities and never infers session type from suffix', () => {
  assert.equal(
    parseClassCode('SYN.R110.1', 'SYN')?.parentClassCode,
    'SYN.R110',
  );
  assert.equal(
    parseClassCode('SYN.R11.TTNT.2', 'SYN')?.parentClassCode,
    'SYN.R11.TTNT',
  );
  assert.equal(
    parseClassCode('SYN.R11.ANTT', 'SYN')?.parentClassCode,
    'SYN.R11.ANTT',
  );
  assert.equal(parseClassCode('SYN.R11.1extra', 'SYN'), null);
  assert.equal(parseClassCode('SYN.R11.1', 'OTHER'), null);
  assert.equal(
    annotateSections([row('SYN.R11.2', 'LT')])[0]?.component,
    'lecture',
  );
  assert.ok(
    annotateSections([row('SYN.R11.2', 'LT')])[0]?.pairingIssues.length,
  );
});
test('matching pair, missing required practice/theory, mismatched parents and lookalike codes remain distinct', () => {
  assert.equal(
    selectionValidation(catalog, ['SYN.R11', 'SYN.R11.1']).valid,
    true,
  );
  assert.equal(
    selectionValidation(catalog, ['SYN.R11', 'SYN.R11.2']).valid,
    true,
  );
  assert.ok(
    selectionValidation(catalog, ['SYN.R11']).issues.some(
      (i) => i.kind === 'missing_practice',
    ),
  );
  assert.ok(
    selectionValidation(catalog, ['SYN.R11.1']).issues.some(
      (i) => i.kind === 'missing_theory',
    ),
  );
  for (const code of ['SYN.R12.1', 'SYN.R110.1'])
    assert.ok(
      selectionValidation(catalog, ['SYN.R11', code]).issues.some(
        (i) => i.kind === 'mismatch',
      ),
    );
});
test('duplicate components and contradictory source links cannot validate; lecture-only courses stay valid', () => {
  assert.ok(
    selectionValidation(catalog, [
      'SYN.R11',
      'SYN.R11.1',
      'SYN.R11.2',
    ]).issues.some((i) => i.kind === 'duplicate_component'),
  );
  assert.ok(
    selectionValidation(catalog, [
      'SYN.R11',
      'SYN.R12',
      'SYN.R11.1',
    ]).issues.some((i) => i.kind === 'duplicate_component'),
  );
  assert.equal(
    selectionValidation([row('ONLY.R11', 'LT', '', 'ONLY')], ['ONLY.R11'])
      .valid,
    true,
  );
  assert.equal(
    selectionValidation(
      [...catalog, row('SYN.R11.3', 'HT1', 'SYN.R12')],
      ['SYN.R11', 'SYN.R11.3'],
    ).valid,
    false,
  );
  assert.equal(
    selectionValidation(
      [...catalog, row('SYN.R11.3', 'HT1', 'SYN.R11', 'OTHER')],
      ['SYN.R11', 'SYN.R11.3'],
    ).valid,
    false,
  );
});
test('source credit totals are counted once for lecture-only courses; ambiguous LT/TH totals stay unknown', () => {
  const only = [
    row('ONLY.R11', 'LT', '', 'ONLY'),
    row('ONLY.R12', 'LT', '', 'ONLY'),
  ];
  assert.equal(
    selectionValidation(only, ['ONLY.R11', 'ONLY.R12']).creditSummary
      .knownCredits,
    3,
  );
  const value = selectionValidation(catalog, [
    'SYN.R11',
    'SYN.R11.1',
  ]).creditSummary;
  assert.equal(value.complete, false);
  assert.equal(value.courses[0]?.credits, null);
  assert.deepEqual(
    value.courses[0]?.components.map((c) => c.sourceCredits),
    ['3', '1'],
  );
});

test('standalone project/thesis/internship rows do not invent a paired lecture requirement from the source sheet flag', () => {
  for (const format of ['ĐA', 'KLTN', 'TTTN']) {
    for (const flag of ['0', '1']) {
      const rows = [{ ...row('SYN.R11', format), raw: { THUCHANH: flag } }];
      const normalized = annotateSections(rows)[0]!;
      assert.equal(normalized.component, 'other');
      assert.deepEqual(normalized.pairingIssues, []);
      assert.equal(normalized.practiceRequired, false);
      assert.equal(selectionValidation(rows, ['SYN.R11']).valid, true);
    }
  }
});
