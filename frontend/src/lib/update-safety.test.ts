import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateIsSafe, blockUpdate, beginLocalWrite } from './update-safety.ts';
import { LocalDatabase } from './local-db/database.ts';
test('updates wait for every form and durable write, including rollback completion', async () => {
  assert.equal(updateIsSafe(), true);
  const a = blockUpdate(),
    b = blockUpdate();
  assert.equal(updateIsSafe(), false);
  a();
  assert.equal(updateIsSafe(), false);
  b();
  const release = beginLocalWrite();
  assert.equal(updateIsSafe(), false);
  release();
  release();
  assert.equal(updateIsSafe(), true);
  await LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
    assert.equal(updateIsSafe(), false);
    await tx.put('events', { id: 'test' });
  });
  assert.equal(updateIsSafe(), true);
  await assert.rejects(
    LocalDatabase.transaction(['events'], 'readwrite', async () => {
      assert.equal(updateIsSafe(), false);
      throw new Error('rollback');
    }),
    /rollback/,
  );
  assert.equal(updateIsSafe(), true);
});
