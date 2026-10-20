import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
let app: INestApplication, base: string;
const clients: { cookie: string; csrf: string; id: string }[] = [];
before(async () => {
  process.env.NODE_ENV = 'test';
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  for (let i = 0; i < 2; i++) {
    const r = await fetch(base + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Weekly event test',
        email: `weekly-${randomBytes(10).toString('hex')}@example.com`,
        password: randomBytes(24).toString('hex'),
      }),
    });
    assert.equal(r.status, 201);
    const value = await r.json();
    clients.push({
      cookie: r.headers.get('set-cookie')!.split(';')[0]!,
      csrf: value.csrfToken,
      id: value.user.id,
    });
  }
});
after(async () => {
  if (app) {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { id: { in: clients.map((c) => c.id) } } });
    await app.close();
  }
});
function req(
  i: number,
  path: string,
  method = 'GET',
  body?: unknown,
  csrf = true,
) {
  return fetch(base + path, {
    method,
    headers: {
      Cookie: clients[i]!.cookie,
      ...(csrf ? { 'X-CSRF-Token': clients[i]!.csrf } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
const payload = () => ({
  requestId: randomUUID(),
  title: 'Synthetic week event',
  category: 'study',
  description: 'Synthetic fixture only',
  weekStart: '2026-10-19',
  weekdays: [1, 3, 7],
  startPeriod: 2,
  endPeriod: 4,
});
test('weekly creation validates all fields before writing and keeps legacy records intact', async () => {
  assert.equal(
    (
      await fetch(base + '/events/week', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload()),
      })
    ).status,
    401,
  );
  assert.equal(
    (await req(0, '/events/week', 'POST', payload(), false)).status,
    403,
  );
  for (const change of [
    { weekStart: '2026-10-20' },
    { weekStart: '2026-02-30' },
    { weekdays: [] },
    { weekdays: [1, 1] },
    { weekdays: [0] },
    { weekdays: [8] },
    { startPeriod: 3, endPeriod: 2 },
    { startPeriod: 0 },
    { endPeriod: 11 },
    { title: '  ' },
  ])
    assert.equal(
      (await req(0, '/events/week', 'POST', { ...payload(), ...change }))
        .status,
      422,
    );
  assert.equal(
    await app
      .get(PrismaService)
      .calendarEvent.count({ where: { ownerId: clients[0]!.id } }),
    0,
  );
});
test('weekly batch is atomic, retry-safe, owned and never expands into future weeks', async () => {
  const body = payload();
  const results = await Promise.all([
    req(0, '/events/week', 'POST', body),
    req(0, '/events/week', 'POST', body),
  ]);
  assert.deepEqual(
    results.map((r) => r.status),
    [201, 201],
  );
  const first = await results[0]!.json(),
    second = await results[1]!.json();
  assert.deepEqual(
    first.items.map((e: { id: string }) => e.id),
    second.items.map((e: { id: string }) => e.id),
  );
  assert.deepEqual(
    first.items.map((e: { date: string }) => e.date.slice(0, 10)),
    ['2026-10-19', '2026-10-21', '2026-10-25'],
  );
  for (const event of first.items) {
    assert.equal(event.start, '08:15');
    assert.equal(event.end, '10:45');
    assert.deepEqual(event.weekdays, []);
    assert.equal(event.recurrenceEnd, null);
    assert.equal(event.timezone, 'Asia/Ho_Chi_Minh');
    assert.equal(event.location, '');
  }
  assert.equal(
    await app
      .get(PrismaService)
      .calendarEvent.count({ where: { ownerId: clients[0]!.id } }),
    3,
  );
  assert.equal(
    (await (await req(0, '/events?from=2026-10-26&to=2026-11-01')).json()).items
      .length,
    0,
  );
  assert.equal(
    (await (await req(1, '/events?from=2026-10-19&to=2026-10-25')).json()).items
      .length,
    0,
  );
  assert.equal((await req(1, `/events/${first.items[0].id}`)).status, 404);
  assert.equal(
    (
      await req(0, '/events/week', 'POST', {
        ...body,
        title: 'Changed payload',
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req(0, '/events/week', 'POST', {
        ...payload(),
        category: 'class',
        startPeriod: 4,
        endPeriod: 4,
        weekdays: [2],
      })
    ).status,
    201,
  );
  const manualClass = await app
    .get(PrismaService)
    .calendarEvent.findFirstOrThrow({
      where: { ownerId: clients[0]!.id, category: 'class' },
    });
  assert.equal(
    (
      await req(0, '/registration-plans', 'POST', {
        title: 'Stable weekly event identity',
        eventIds: [manualClass.id],
      })
    ).status,
    201,
  );
  const legacy = await req(0, '/events', 'POST', {
    title: 'Legacy evening',
    category: 'personal',
    date: '2026-10-19',
    start: '17:30',
    end: '18:30',
    location: 'Original location',
    weekdays: [1],
    recurrenceEnd: '2026-12-31',
  });
  assert.equal(legacy.status, 201);
  const old = await legacy.json();
  await req(0, '/events/week', 'POST', {
    ...payload(),
    weekStart: '2026-12-28',
    weekdays: [1, 7],
  });
  const preserved = await (await req(0, `/events/${old.id}`)).json();
  assert.equal(preserved.start, '17:30');
  assert.equal(preserved.location, 'Original location');
  assert.deepEqual(preserved.weekdays, [1]);
  assert.equal(preserved.recurrenceEnd.slice(0, 10), '2026-12-31');
});
test('batch rolls back all days if any row fails, retaining unrelated owner data', async () => {
  const prisma = app.get(PrismaService);
  const count = await prisma.calendarEvent.count({
    where: { ownerId: clients[0]!.id },
  });
  // A PostgreSQL check constraint scoped to a unique synthetic title deliberately rejects one day.
  const guard = 'WeeklyTestGuard_' + randomBytes(6).toString('hex'),
    title = 'Rollback-' + randomUUID();
  await prisma.$executeRawUnsafe(
    `ALTER TABLE "CalendarEvent" ADD CONSTRAINT "${guard}" CHECK (NOT ("title" = '${title}' AND "date" = DATE '2026-10-21'))`,
  );
  try {
    assert.equal(
      (await req(0, '/events/week', 'POST', { ...payload(), title })).status,
      500,
    );
    assert.equal(
      await prisma.calendarEvent.count({ where: { ownerId: clients[0]!.id } }),
      count,
    );
  } finally {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "CalendarEvent" DROP CONSTRAINT "${guard}"`,
    );
  }
});
