import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { catalogFixture } from './catalog.fixture';
import {
  readStoredCatalog,
  writeStoredCatalog,
} from '../src/course-catalog/catalog-store';
import { mergeSummaries } from '../src/course-catalog/summary-import';

test('PostgreSQL catalog import is repeatable and isolated from personal records; scoped fixture transaction rolls back', async () => {
  const db = new PrismaClient();
  const rollback = new Error('Rollback synthetic shared reference fixtures');
  const code = 'TEST_' + randomUUID().replace(/-/g, '').toUpperCase();
  try {
    const userCount = await db.user.count();
    const before = await readStoredCatalog(db);
    assert.ok(before);
    await assert.rejects(
      db.$transaction(
        async (tx) => {
          const fixture = catalogFixture();
          const course = { ...fixture.courses[0]!, code };
          const data = { ...fixture, courses: [course] };
          const original = structuredClone(data);
          const text = `1\n${code}\nIncoming fixture name\nDifferent synthetic summary`;
          const merged = mergeSummaries(
            data,
            text,
            'Synthetic transaction-only fixture',
            1,
          );
          assert.equal(merged.report.conflicts.length, 2);
          await writeStoredCatalog(tx, merged.dataset);
          await writeStoredCatalog(
            tx,
            mergeSummaries(
              merged.dataset,
              text,
              'Synthetic transaction-only fixture',
              1,
            ).dataset,
          );
          const stored = (await readStoredCatalog(tx))!.courses.filter(
            (c) => c.code === code,
          );
          assert.equal(stored.length, 1);
          assert.deepEqual(stored[0], original.courses[0]);
          assert.equal(await tx.user.count(), userCount);
          throw rollback;
        },
        { timeout: 60000 },
      ),
      (error: unknown) => error === rollback,
    );
    assert.equal(await db.sharedCourse.count({ where: { code } }), 0);
    const after = await readStoredCatalog(db);
    const canonical = (value: NonNullable<typeof before>) =>
      JSON.stringify({
        programs: value.programs.sort((a, b) => a.id.localeCompare(b.id)),
        courses: value.courses.sort((a, b) => a.code.localeCompare(b.code)),
      });
    assert.equal(canonical(after!), canonical(before));
    assert.equal(await db.user.count(), userCount);
  } finally {
    await db.$disconnect();
  }
});
