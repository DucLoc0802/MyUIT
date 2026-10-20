import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import {
  importCurricula,
  loadCurriculumFiles,
  curriculumHash,
} from '../src/curricula/curriculum.store';

test(
  'all twelve curricula import into an empty isolated PostgreSQL schema; repeat/update/rollback preserve pinned selection',
  { timeout: 120000 },
  async () => {
    const schema = 'myuit_curriculum_test_' + randomBytes(10).toString('hex');
    assert.match(schema, /^myuit_curriculum_test_[a-f0-9]{20}$/);
    const admin = new PrismaClient(),
      url = new URL(process.env.DATABASE_URL!);
    url.searchParams.set('schema', schema);
    const isolated = new PrismaClient({ datasourceUrl: url.toString() });
    let created = false;
    try {
      await admin.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
      created = true;
      const root = resolve(__dirname, '../../..');
      const migrate = spawnSync(
        process.execPath,
        [
          resolve(root, 'node_modules/prisma/build/index.js'),
          'migrate',
          'deploy',
          '--schema',
          resolve(root, 'backend/prisma/schema.prisma'),
        ],
        {
          env: { ...process.env, DATABASE_URL: url.toString() },
          encoding: 'utf8',
          windowsHide: true,
          timeout: 60000,
        },
      );
      assert.equal(
        migrate.status,
        0,
        'All existing migrations must apply in the isolated test schema.',
      );
      assert.equal(await isolated.sharedCourse.count(), 0);
      assert.equal(await isolated.curriculum.count(), 0);
      const documents = loadCurriculumFiles();
      const first = await isolated.$transaction(
        (tx) => importCurricula(tx, documents),
        { timeout: 90000 },
      );
      assert.equal(first.insertedVersions, 12);
      assert.equal(first.newCourses, 472);
      assert.equal(await isolated.curriculumCourse.count(), 856);
      const again = await isolated.$transaction(
        (tx) => importCurricula(tx, documents),
        { timeout: 90000 },
      );
      assert.equal(again.insertedVersions, 0);
      assert.equal(again.newCourses, 0);
      assert.equal(await isolated.curriculumVersion.count(), 12);
      const d = structuredClone(
        documents.find((d) => d.curriculum_id === 'he-thong-thong-tin')!,
      );
      const originalVersion = d.curriculum_id + ':' + curriculumHash(d);
      const user = await isolated.user.create({
        data: {
          email: 'isolated@example.com',
          displayName: 'Synthetic isolated schema user',
          passwordHash: 'non-login synthetic fixture',
        },
      });
      await isolated.studentCurriculumSelection.create({
        data: {
          ownerId: user.id,
          versionId: originalVersion,
          specializationId: 'is-management',
          revision: 1,
        },
      });
      d.program.name = 'Synthetic updated source revision';
      const update = await isolated.$transaction(
        (tx) => importCurricula(tx, [d]),
        { timeout: 90000 },
      );
      assert.equal(update.insertedVersions, 1);
      assert.equal(update.newCourses, 0);
      assert.equal(
        (
          await isolated.studentCurriculumSelection.findUniqueOrThrow({
            where: { ownerId: user.id },
          })
        ).versionId,
        originalVersion,
      );
      const current = await isolated.curriculum.findUniqueOrThrow({
        where: { id: d.curriculum_id },
      });
      assert.notEqual(current.currentVersionId, originalVersion);
      const rollback = new Error('Synthetic failure after import writes');
      d.program.name = 'Synthetic failing revision';
      await assert.rejects(
        isolated.$transaction(
          async (tx) => {
            await importCurricula(tx, [d]);
            throw rollback;
          },
          { timeout: 90000 },
        ),
        (e) => e === rollback,
      );
      assert.equal(await isolated.curriculumVersion.count(), 13);
      assert.equal(
        (
          await isolated.curriculum.findUniqueOrThrow({
            where: { id: d.curriculum_id },
          })
        ).currentVersionId,
        current.currentVersionId,
      );
      assert.equal(await isolated.user.count(), 1);
      assert.equal(await isolated.sharedCourse.count(), 472);
    } finally {
      await isolated.$disconnect();
      if (created) {
        assert.match(schema, /^myuit_curriculum_test_[a-f0-9]{20}$/);
        await admin.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
      }
      await admin.$disconnect();
    }
  },
);
