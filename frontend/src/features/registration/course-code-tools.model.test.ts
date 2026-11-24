import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import {
  exportCodes,
  matchCodes,
  registrationScript,
} from './course-code-tools.model.ts';
import type { PlannerSection } from '../../domain/registration-plans/registration-planner.ts';

test('code lists preserve exact suffixes/order, normalize comma/newline whitespace and never interpret JavaScript', () => {
  assert.equal(
    exportCodes(['IS207.R11', 'IS207.R11.2', 'IS207.R11', '  IT002.R110.1 ']),
    'IS207.R11,IS207.R11.2,IT002.R110.1',
  );
  const sections = [
    { code: 'IS207.R11', scheduleStatus: 'fixed' },
    { code: 'IS207.R11.2', scheduleStatus: 'lecturer_arranged' },
    { code: 'BAD.R11', scheduleStatus: 'needs_review' },
  ] as PlannerSection[];
  const result = matchCodes(
    ' IS207.R11,\nIS207.R11.2,,IS207.R11\r\nBAD.R11,is207.r11,alert(1)',
    sections,
  );
  assert.deepEqual(result.matched, ['IS207.R11', 'IS207.R11.2', 'BAD.R11']);
  assert.deepEqual(result.unknown, ['is207.r11', 'alert(1)']);
  assert.deepEqual(result.unavailable, ['BAD.R11']);
  assert.throws(() => matchCodes('x'.repeat(20001), sections));
});

test('generated helper uses exact cells, skips checked/disabled/ambiguous rows, reports failures and is retry-safe', () => {
  let clicked = 0;
  const checkbox = (
    checked = false,
    disabled = false,
    keepsSelection = true,
  ) => ({
    checked,
    disabled,
    matches: () => disabled,
    getAttribute: () => null,
    click() {
      clicked++;
      if (keepsSelection) this.checked = !this.checked;
    },
  });
  const fresh = checkbox(),
    already = checkbox(true),
    locked = checkbox(false, true),
    prevented = checkbox(false, false, false);
  const row = (code: string, boxes: unknown[]) => ({
    cells: [{ textContent: code }],
    querySelectorAll: () => boxes,
  });
  const rows = [
    row('SYN.R11', [fresh]),
    row('SYN.R12', [already]),
    row('SYN.R13', [locked]),
    row('SYN.R14', []),
    row('SYN.R15', [checkbox()]),
    row('SYN.R15', [checkbox()]),
    row('SYN.R110', [checkbox()]),
    row('SYN.R16', [prevented]),
  ];
  const context = {
    document: { querySelectorAll: () => [{ querySelectorAll: () => rows }] },
    console: { log() {}, info() {}, warn() {} },
  };
  const script = registrationScript([
    'SYN.R11',
    'SYN.R12',
    'SYN.R13',
    'SYN.R14',
    'SYN.R15',
    'SYN.R16',
    'SYN.R1',
    'SYN.R11',
  ]);
  const result = JSON.parse(JSON.stringify(runInNewContext(script, context)));
  assert.deepEqual(result.selected, ['SYN.R11']);
  assert.deepEqual(result.alreadyChecked, ['SYN.R12']);
  assert.deepEqual(result.notFound, ['SYN.R1']);
  assert.equal(result.needsReview.length, 4);
  assert.equal(clicked, 2);
  runInNewContext(script, context);
  assert.equal(fresh.checked, true);
  assert.equal(already.checked, true);
  assert.equal(clicked, 3); // only the rejected checkbox is retried, never a selected one
  assert.equal(
    runInNewContext(script, {
      document: { querySelectorAll: () => [] },
      console: context.console,
    }),
    undefined,
  );
});

test('script data is safely serialized and never becomes executable interpolation', () => {
  const malicious = [
    '${globalThis.compromised=true}',
    '`;globalThis.compromised=true;//',
    '";globalThis.compromised=true;//',
  ];
  const context = {
    document: { querySelectorAll: () => [] },
    console: { warn() {} },
    compromised: false,
  };
  const script = registrationScript(malicious);
  assert.match(script, /var monDangKy = /);
  runInNewContext(script, context);
  assert.equal(context.compromised, false);
  assert.doesNotMatch(
    script,
    /\b(fetch|XMLHttpRequest|eval)\s*\(|\.submit\s*\(/,
  );
});
