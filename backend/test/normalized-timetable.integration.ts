import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { readTimetableWorkbook } from '../src/timetable/timetable-workbook';
import { sectionGroupFixture } from './timetable.fixture';
let app: INestApplication, db: PrismaService, base: string;
const users: { id: string; cookie: string; csrf: string }[] = [];
before(async () => {
  process.env.NODE_ENV = 'test';
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  db = app.get(PrismaService);
});
after(async () => {
  if (db && users.length)
    await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
  if (app) await app.close();
});
async function account() {
  const response = await fetch(base + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      displayName: 'Synthetic import test',
      email: `import-${randomBytes(8).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
    }),
  });
  assert.equal(response.status, 201);
  const data = await response.json();
  const user = {
    id: data.user.id as string,
    cookie: response.headers.get('set-cookie')!.split(';')[0]!,
    csrf: data.csrfToken as string,
  };
  users.push(user);
  return user;
}
test('normalized catalog save enforces session, CSRF, strict source bounds, ownership and idempotency without calendar writes', async () => {
  const a = await account(),
    b = await account();
  const { sheets } = await readTimetableWorkbook(await sectionGroupFixture());
  const payload = {
    fileName: 'synthetic.xlsx',
    confirmedConventions: true,
    sheets,
  };
  const request = (body: unknown, user?: typeof a, csrf = true) =>
    fetch(base + '/timetable-imports/normalized', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(user
          ? {
              Cookie: user.cookie,
              ...(csrf ? { 'X-CSRF-Token': user.csrf } : {}),
            }
          : {}),
      },
      body: JSON.stringify(body),
    });
  assert.equal((await request(payload)).status, 401);
  assert.equal((await request(payload, a, false)).status, 403);
  const malformed = await fetch(base + '/timetable-imports/normalized', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalid',
  });
  assert.equal(malformed.status, 400);
  for (const body of [
    { ...payload, ownerId: b.id },
    { ...payload, sections: [] },
    { ...payload, confirmedConventions: false },
    { ...payload, fileName: 'wrong.csv' },
    { ...payload, sheets: Array(3).fill(sheets[0]) },
    {
      ...payload,
      sheets: [
        { ...sheets[0], rows: [{ row: 2, raw: { MALOP: 7 } }] },
        sheets[1],
      ],
    },
  ])
    assert.equal((await request(body, a)).status, 422);
  const responses = await Promise.all([
    request(payload, a),
    request(payload, a),
  ]);
  for (const response of responses)
    assert.equal(
      response.status,
      201,
      response.status === 201 ? undefined : await response.clone().text(),
    );
  const [one, two] = await Promise.all(responses.map((r) => r.json()));
  assert.equal(one.id, two.id);
  assert.equal(one.sections[0].meetings[0].start, '07:30');
  assert.equal(await db.calendarEvent.count({ where: { ownerId: a.id } }), 0);
  assert.equal(await db.timetableImport.count({ where: { ownerId: a.id } }), 1);
  assert.equal(
    (
      await fetch(base + `/timetable-imports/${one.id}`, {
        headers: { Cookie: b.cookie },
      })
    ).status,
    404,
  );
  const other = await (await request(payload, b)).json();
  assert.notEqual(one.id, other.id);
  const c = await account();
  const multipart = new FormData();
  multipart.set(
    'file',
    new Blob([new Uint8Array(await sectionGroupFixture())]),
    'synthetic.xlsx',
  );
  multipart.set('confirmedConventions', 'true');
  const uploaded = await fetch(base + '/timetable-imports', {
    method: 'POST',
    headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf },
    body: multipart,
  });
  assert.equal(uploaded.status, 201);
  const legacy = await uploaded.json();
  assert.equal((await (await request(payload, c)).json()).id, legacy.id);
  const plan = await fetch(base + '/registration-plans/imported', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: b.cookie,
      'X-CSRF-Token': b.csrf,
    },
    body: JSON.stringify({
      title: 'Synthetic',
      importId: one.id,
      codes: ['PAIR001.R11', 'PAIR001.R11.1'],
    }),
  });
  assert.equal(plan.status, 404);
  const tooLarge = await request(
    { ...payload, padding: 'a'.repeat(10 * 1024 * 1024) },
    a,
  );
  assert.equal(tooLarge.status, 413);
  // More than 100 KB remains accepted only on the scoped JSON import route.
  const large = structuredClone(payload);
  for (const sheet of large.sheets)
    for (const row of sheet.rows)
      for (let n = 0; n < 8; n++) row.raw[`EXTRA${n}`] = 'x'.repeat(1800);
  assert.ok(JSON.stringify(large).length > 100_000);
  assert.equal((await request(large, a)).status, 201);
});
