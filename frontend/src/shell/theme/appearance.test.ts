import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import {
  appearanceBootstrap,
  parseAppearance,
  resolveAppearance,
} from './appearance.ts';

test('appearance defaults invalid or absent preferences to system', () => {
  for (const value of [null, undefined, '', 'auto', 'DARK', '<script>'])
    assert.equal(parseAppearance(value), 'system');
  assert.equal(parseAppearance('light'), 'light');
  assert.equal(parseAppearance('dark'), 'dark');
});

test('explicit appearance overrides OS preference and system follows both schemes', () => {
  for (const osDark of [true, false]) {
    assert.equal(resolveAppearance('light', osDark), 'light');
    assert.equal(resolveAppearance('dark', osDark), 'dark');
    assert.equal(
      resolveAppearance('system', osDark),
      osDark ? 'dark' : 'light',
    );
  }
});

test('prepaint bootstrap agrees with the client resolver for every mode', () => {
  for (const stored of [null, 'light', 'dark', 'system', 'unknown']) {
    for (const systemDark of [true, false]) {
      const root = { dataset: {} as Record<string, string> };
      runInNewContext(appearanceBootstrap, {
        document: { documentElement: root },
        localStorage: { getItem: () => stored },
        matchMedia: () => ({ matches: systemDark }),
      });
      assert.equal(root.dataset.appearance, parseAppearance(stored));
      assert.equal(
        root.dataset.theme,
        resolveAppearance(parseAppearance(stored), systemDark),
      );
    }
  }
});

test('blocked storage still resolves the system theme before paint', () => {
  const root = { dataset: {} as Record<string, string> };
  runInNewContext(appearanceBootstrap, {
    document: { documentElement: root },
    localStorage: {
      getItem: () => {
        throw new Error('Storage blocked');
      },
    },
    matchMedia: () => ({ matches: true }),
  });
  assert.equal(root.dataset.appearance, 'system');
  assert.equal(root.dataset.theme, 'dark');
});
