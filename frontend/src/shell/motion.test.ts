import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motionDurationMillis } from './motion.ts';

test('motion duration tokens support minified seconds and authored milliseconds', () => {
  assert.equal(motionDurationMillis('280ms'), 280);
  assert.equal(motionDurationMillis(' .28s '), 280);
  assert.equal(motionDurationMillis('0s'), 0);
  assert.equal(motionDurationMillis('bad'), 0);
});
