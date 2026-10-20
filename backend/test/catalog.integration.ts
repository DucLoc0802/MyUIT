import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { catalogFixture } from './catalog.fixture';
let app: INestApplication,
  base: string,
  cookie: string,
  csrf: string,
  userId: string;
let directory: string, file: string;
const previous = process.env.COURSE_CATALOG_FILE;
before(async () => {
  directory = mkdtempSync(join(tmpdir(), 'myuit-catalog-'));
  file = join(directory, 'catalog.json');
  writeFileSync(file, JSON.stringify(catalogFixture()));
  process.env.COURSE_CATALOG_FILE = file;
  process.env.NODE_ENV = 'test';
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  const registered = await fetch(base + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `catalog-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
      displayName: 'Catalog integration',
    }),
  });
  assert.equal(registered.status, 201);
  const body = (await registered.json()) as {
    user: { id: string };
    csrfToken: string;
  };
  cookie = registered.headers.get('set-cookie')!.split(';')[0]!;
  csrf = body.csrfToken;
  userId = body.user.id;
});
after(async () => {
  if (app) {
    if (userId)
      await app.get(PrismaService).user.delete({ where: { id: userId } });
    await app.close();
  }
  if (file) unlinkSync(file);
  if (directory) rmdirSync(directory);
  if (previous === undefined) delete process.env.COURSE_CATALOG_FILE;
  else process.env.COURSE_CATALOG_FILE = previous;
});
const read = (path: string) =>
  fetch(base + path, { headers: { Cookie: cookie } });
test('catalog HTTP auth, query validation, contextual filters, pagination and details', async () => {
  assert.equal((await fetch(base + '/courses')).status, 401);
  assert.equal((await read('/courses?pageSize=51')).status, 422);
  assert.equal((await read('/courses?requirementType=unknown')).status, 422);
  assert.equal((await read('/courses?syllabus=true')).status, 422);
  const result = await (await read('/courses?q=xu%20ly%20du%20lieu')).json();
  assert.equal(result.total, 1);
  assert.equal((await (await read('/courses?q=TEST100.R11')).json()).total, 0);
  assert.equal(
    (
      await (
        await read('/courses?programId=test-a&requirementType=elective')
      ).json()
    ).total,
    0,
  );
  assert.equal(
    (
      await (
        await read('/courses?programId=test-b&requirementType=elective')
      ).json()
    ).total,
    1,
  );
  assert.equal((await (await read('/courses?page=2')).json()).items.length, 3);
  const detail = await (await read('/courses/test100')).json();
  assert.equal(detail.credits, 3);
  assert.equal(detail.requirements.length, 2);
  assert.equal(JSON.stringify(detail).includes('sourceReference'), false);
  assert.equal((await read('/courses/MISSING')).status, 404);
});
test('catalog is read-only and does not mutate student modules or expose internal metadata', async () => {
  const prisma = app.get(PrismaService);
  const before = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { records: true, events: true, plans: true, goals: true },
  });
  await read('/courses');
  await read('/courses/TEST100');
  await read('/courses/options');
  for (const method of ['POST', 'PUT', 'DELETE'])
    assert.equal(
      (
        await fetch(base + '/courses', {
          method,
          headers: { Cookie: cookie, 'X-CSRF-Token': csrf },
        })
      ).status,
      404,
    );
  const after = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { records: true, events: true, plans: true, goals: true },
  });
  assert.deepEqual(after, before);
  const opts = await (await read('/courses/options')).json();
  assert.equal(opts.programs.length, 3);
  assert.equal(opts.recommendedProgramId, null);
  assert.equal(JSON.stringify(opts).includes('sourceReference'), false);
});
