import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { readStoredCatalog } from '../src/course-catalog/catalog-store';
import { prepareReview } from '../src/course-catalog/technology-review';
import { createApp } from '../src/bootstrap';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';

test('actual operator dry-run/apply/repeat use current PostgreSQL evidence and only a private test sidecar', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'myuit-tech-import-'));
  const db = new PrismaClient();
  let app: INestApplication | undefined, userId: string | undefined;
  const previous = process.env.COURSE_TECHNOLOGIES_FILE;
  const productionPath = resolve(
    __dirname,
    '../../data/course-technologies.approved.json',
  );
  const productionBefore = readFileSync(productionPath, 'utf8');
  try {
    const mapping = resolve(
      __dirname,
      '../../data/technology-review/sources/proposed-mapping.json',
    );
    const source = resolve(
      __dirname,
      '../../data/sources/course-summaries-2026-10-20.txt',
    );
    const review = prepareReview(
      JSON.parse(readFileSync(mapping, 'utf8')),
      readFileSync(source, 'utf8'),
    );
    const java = review.candidates.find(
      (c) => c.courseCode === 'IS216' && c.technology === 'Java',
    )!;
    const approved = join(directory, 'approved.json'),
      decisions = join(directory, 'decisions.json');
    writeFileSync(approved, JSON.stringify({ version: 1, relationships: [] }));
    writeFileSync(
      decisions,
      JSON.stringify([
        {
          candidateId: java.id,
          status: 'approved',
          reviewer: 'AUTOMATED_PRIVATE_TEST_NOT_OWNER_APPROVAL',
          reviewedAt: '2026-10-20T00:00:00+07:00',
          reason: 'Private integration fixture only',
          relevance: 'primary',
          priority: 0,
          acknowledgedIssues: [],
        },
      ]),
    );
    const before = await readStoredCatalog(db),
      userCount = await db.user.count();
    const run = (mode: string, name: string) => {
      const report = join(directory, name + '.json');
      const result = spawnSync(
        process.execPath,
        [
          resolve(__dirname, '../src/course-catalog/technology-cli.js'),
          mode,
          mapping,
          source,
          decisions,
          report,
        ],
        {
          encoding: 'utf8',
          env: { ...process.env, COURSE_TECHNOLOGIES_FILE: approved },
          timeout: 30000,
        },
      );
      assert.equal(result.status, 0, result.stderr);
      return JSON.parse(readFileSync(report, 'utf8')) as {
        inserted: number;
        unchanged: number;
        publishedAfterApply: number;
      };
    };
    assert.equal(run('dry-run', 'dry').inserted, 1);
    assert.equal(
      JSON.parse(readFileSync(approved, 'utf8')).relationships.length,
      0,
    );
    assert.equal(run('apply', 'first').inserted, 1);
    const bytes = readFileSync(approved, 'utf8');
    assert.equal(run('apply', 'repeat').unchanged, 1);
    assert.equal(readFileSync(approved, 'utf8'), bytes);
    assert.deepEqual(await readStoredCatalog(db), before);
    assert.equal(await db.user.count(), userCount);
    assert.equal(readFileSync(productionPath, 'utf8'), productionBefore);
    process.env.COURSE_TECHNOLOGIES_FILE = approved;
    process.env.NODE_ENV = 'test';
    ({ app } = await createApp());
    await app.listen(0, '127.0.0.1');
    const base = (await app.getUrl()) + '/api/v1';
    const registered = await fetch(base + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `technology-${randomUUID()}@example.com`,
        displayName: 'Technology HTTP fixture',
        password: randomUUID() + randomUUID(),
      }),
    });
    assert.equal(registered.status, 201);
    userId = ((await registered.json()) as { user: { id: string } }).user.id;
    const headers = {
      Cookie: registered.headers.get('set-cookie')!.split(';')[0]!,
    };
    const detail = (await (
      await fetch(base + '/courses/IS216', { headers })
    ).json()) as { technologies: unknown };
    assert.deepEqual(detail.technologies, [{ id: 'java', name: 'Java' }]);
    assert.equal(JSON.stringify(detail).includes('evidence_excerpt'), false);
    assert.equal(JSON.stringify(detail).includes('reviewer'), false);
    const zero = (await (
      await fetch(base + '/courses/CS114', { headers })
    ).json()) as { technologies: unknown };
    assert.deepEqual(zero.technologies, []);
    assert.deepEqual(
      await (await fetch(base + '/academic/records', { headers })).json(),
      [],
    );
    assert.deepEqual(await readStoredCatalog(db), before);
  } finally {
    if (userId) await db.user.delete({ where: { id: userId } });
    await app?.close();
    await db.$disconnect();
    if (previous === undefined) delete process.env.COURSE_TECHNOLOGIES_FILE;
    else process.env.COURSE_TECHNOLOGIES_FILE = previous;
    rmSync(directory, { recursive: true, force: true });
  }
});
