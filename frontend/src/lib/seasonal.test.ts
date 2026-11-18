import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import {
  christmasActive,
  parseSeasonalPreferences,
  vietnamSeasonDate,
  seasonalBootstrap,
  applySeasonalPreferences,
  DEFAULT_SEASONAL,
} from './seasonal.ts';
test('automatic Christmas includes November 15 through January 10 using Vietnam calendar boundaries', () => {
  for (const [time, active] of [
    ['2026-11-14T16:59:59Z', false],
    ['2026-11-14T17:00:00Z', true],
    ['2026-11-30T16:59:59Z', true],
    ['2026-11-30T17:00:00Z', true],
    ['2026-12-25T00:00:00Z', true],
    ['2026-12-31T16:59:59Z', true],
    ['2026-12-31T17:00:00Z', true],
    ['2027-01-10T16:59:59Z', true],
    ['2027-01-10T17:00:00Z', false],
    ['2027-06-01T00:00:00Z', false],
  ] as const)
    assert.equal(
      christmasActive('auto', vietnamSeasonDate(new Date(time))),
      active,
    );
  assert.equal(christmasActive('auto', '2027-12-01'), true);
  assert.equal(christmasActive('auto', '2027-11-15'), true);
  assert.equal(christmasActive('auto', '2028-01-10'), true);
});
test('explicit on/off wins over season and subordinate preferences survive parsing', () => {
  assert.equal(christmasActive('on', '2026-06-18'), true);
  assert.equal(christmasActive('off', '2026-12-25'), false);
  assert.deepEqual(
    parseSeasonalPreferences(
      '{"version":1,"mode":"off","snowfall":false,"mascot":false}',
    ),
    { version: 1, mode: 'off', snowfall: false, mascot: false },
  );
  for (const v of [null, 'bad', '{}', '{"version":2}'])
    assert.deepEqual(parseSeasonalPreferences(v), DEFAULT_SEASONAL);
});
test('prepaint and hydrated seasonal resolvers agree, including blocked storage', () => {
  for (const mode of ['auto', 'on', 'off'] as const)
    for (const date of [
      '2026-11-14T16:59:59Z',
      '2026-11-14T17:00:00Z',
      '2026-12-25T00:00:00Z',
      '2027-01-10T16:59:59Z',
      '2027-01-10T17:00:00Z',
    ]) {
      const root = { dataset: {} as Record<string, string> };
      const stored = { ...DEFAULT_SEASONAL, mode };
      class FixedDate extends Date {
        constructor() {
          super(date);
        }
      }
      runInNewContext(seasonalBootstrap, {
        Date: FixedDate,
        Intl,
        document: { documentElement: root },
        localStorage: { getItem: () => JSON.stringify(stored) },
      });
      const expected = { dataset: {} as Record<string, string> };
      applySeasonalPreferences(
        stored,
        vietnamSeasonDate(new Date(date)),
        expected,
      );
      assert.deepEqual(root, expected);
    }
  const root = { dataset: {} as Record<string, string> };
  runInNewContext(seasonalBootstrap, {
    Date,
    Intl,
    document: { documentElement: root },
    localStorage: {
      getItem: () => {
        throw Error('blocked');
      },
    },
  });
  assert.equal(root.dataset.seasonMode, 'auto');
});
