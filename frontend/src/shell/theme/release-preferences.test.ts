import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURRENT_RELEASE, RELEASE_NOTES } from '../../config/release-notes.ts';
import {
  parseReleasePreferences,
  parseReleaseSession,
  releasePreferencesAfterDismiss,
  shouldAnnounceRelease,
} from './release-preferences.ts';
test('release preferences safely handle missing, malformed and unsupported storage', () => {
  for (const raw of [null, '', 'bad', 'null', '{"version":2,"suppressed":[]}'])
    assert.deepEqual(parseReleasePreferences(raw), {
      version: 1,
      suppressed: [],
    });
  assert.deepEqual(
    parseReleasePreferences('{"version":1,"suppressed":["a",null,"a",7,""]}')
      .suppressed,
    ['a'],
  );
  assert.deepEqual(parseReleaseSession('bad'), []);
});
test('checked suppression belongs only to the dismissed release and manual unchecking restores eligibility', () => {
  const before = parseReleasePreferences(null),
    after = releasePreferencesAfterDismiss(before, 'old', true);
  assert.equal(shouldAnnounceRelease('old', after, []), false);
  assert.equal(shouldAnnounceRelease('new', after, []), true);
  assert.equal(
    shouldAnnounceRelease(
      'old',
      releasePreferencesAfterDismiss(after, 'old', false),
      [],
    ),
    true,
  );
  assert.deepEqual(before, { version: 1, suppressed: [] });
});
test('unchecked dismissal lasts across route changes/reloads in this tab session without suppressing later sessions', () => {
  const prefs = releasePreferencesAfterDismiss(
    parseReleasePreferences(null),
    'release',
    false,
  );
  const session = parseReleaseSession(JSON.stringify(['release']));
  assert.equal(shouldAnnounceRelease('release', prefs, session), false);
  assert.equal(shouldAnnounceRelease('release', prefs, []), true);
});
test('release content has stable unique IDs, concise real highlights and no fabricated deployment date', () => {
  assert.equal(
    new Set(RELEASE_NOTES.map((r) => r.id)).size,
    RELEASE_NOTES.length,
  );
  assert.ok(CURRENT_RELEASE.id);
  for (const note of RELEASE_NOTES) {
    assert.ok(note.highlights.length >= 3 && note.highlights.length <= 5);
    assert.equal(
      new Set(note.highlights.map((h) => h.id)).size,
      note.highlights.length,
    );
    assert.equal('date' in note, false);
  }
});
