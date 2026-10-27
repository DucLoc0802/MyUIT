import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyticsPageUrl } from './analytics-privacy.ts';

test('page analytics strips search, fragments and private dynamic identifiers', () => {
  assert.equal(
    analyticsPageUrl('https://example.com/academic?q=private-grade#journal'),
    'https://example.com/academic',
  );
  assert.equal(
    analyticsPageUrl('https://example.com/goals/private-user-id?note=secret'),
    'https://example.com/goals/[goalId]',
  );
  assert.equal(
    analyticsPageUrl('https://example.com/courses/IT001/'),
    'https://example.com/courses/[courseCode]',
  );
  assert.equal(
    analyticsPageUrl('https://example.com/?utm_source=test'),
    'https://example.com/',
  );
  assert.equal(
    analyticsPageUrl('https://example.com/settings/'),
    'https://example.com/settings',
  );
  assert.equal(
    analyticsPageUrl('https://example.com:444/goals'),
    'https://example.com:444/goals',
  );
});

test('unknown, malformed, non-web and nested private paths are not tracked', () => {
  for (const url of [
    'invalid',
    '/goals',
    'file:///goals',
    'javascript:alert(1)',
    'https://example.com/private-user-name',
    'https://example.com/goals/id/private-note',
    'https://example.com/api/backup',
  ])
    assert.equal(analyticsPageUrl(url), null);
});
