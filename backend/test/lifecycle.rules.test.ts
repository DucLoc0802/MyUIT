import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  confirmationGroups,
  importedSnapshots,
} from '../src/registration-plans/lifecycle.rules';
const section = (code: string, format = 'LT', courseCode = 'SYN') => ({
  code,
  courseCode,
  format,
  theoryCode: '',
  credits: '3',
});
test('confirmation groups use exact course/parent identity and keep lecture-only/special rows independent', () => {
  const catalog = [
    section('SYN.R11'),
    section('SYN.R11.1', 'HT1'),
    section('SYN.R110'),
    section('SYN.R110.1', 'HT1'),
    section('ONLY.R11', 'LT', 'ONLY'),
  ];
  const groups = confirmationGroups(
    catalog,
    catalog.map((s) => s.code),
  );
  assert.equal(groups.length, 3);
  assert.deepEqual(groups[0]?.codes, ['SYN.R11', 'SYN.R11.1']);
  assert.deepEqual(groups[1]?.codes, ['SYN.R110', 'SYN.R110.1']);
  assert.deepEqual(groups[2]?.codes, ['ONLY.R11']);
  assert.equal(
    confirmationGroups(
      [section('SYN.R11.TTNT'), section('SYN.R11.TTNT.2', 'HT2')],
      ['SYN.R11.TTNT', 'SYN.R11.TTNT.2'],
    )[0]?.parentClassCode,
    'SYN.R11.TTNT',
  );
  assert.equal(
    confirmationGroups([section('SYN.R11', 'ĐA')], ['SYN.R11'])[0]?.codes
      .length,
    1,
  );
});
test('legacy snapshot detection never treats an event title as imported provenance', () => {
  assert.equal(importedSnapshots([{ id: 'manual', title: 'SYN.R11' }]), null);
  assert.equal(
    importedSnapshots([
      {
        kind: 'imported',
        importId: 'source',
        code: 'SYN.R11',
        title: 'Synthetic',
        registered: true,
      },
    ])?.[0]?.code,
    'SYN.R11',
  );
  assert.equal(
    importedSnapshots([
      {
        kind: 'imported',
        importId: 'source',
        code: 'SYN.R11',
        title: 'Synthetic',
        registered: 'true',
      },
    ]),
    null,
  );
});
