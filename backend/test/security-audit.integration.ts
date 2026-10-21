import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { sectionGroupFixture } from './timetable.fixture';
import { parseTimetable } from '../src/timetable/timetable.rules';

let app: INestApplication, db: PrismaService, base: string;
let document: Awaited<ReturnType<typeof createApp>>['document'];
const users: { id: string; cookie: string; csrf: string }[] = [];
before(async () => {
  process.env.NODE_ENV = 'test';
  ({ app, document } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  db = app.get(PrismaService);
});
after(async () => {
  if (db && users.length)
    await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
  if (app) await app.close();
});
async function register() {
  const response = await fetch(base + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `security-${randomBytes(10).toString('hex')}@example.com`,
      password: randomBytes(24).toString('hex'),
      displayName: 'Synthetic security audit',
    }),
  });
  assert.equal(response.status, 201);
  const value = await response.json();
  const user = {
    id: value.user.id as string,
    cookie: response.headers.get('set-cookie')!.split(';')[0]!,
    csrf: value.csrfToken as string,
  };
  users.push(user);
  return user;
}
test('every documented private operation rejects unauthenticated access independently of the UI', async () => {
  let checked = 0;
  for (const [path, item] of Object.entries(document.paths)) {
    if (
      [
        '/api/v1/health',
        '/api/v1/auth/login',
        '/api/v1/auth/register',
      ].includes(path)
    )
      continue;
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      if (!item?.[method]) continue;
      const route = path
        .replace(/\{date\}/g, '2026-10-20')
        .replace(/\{[^}]+\}/g, randomUUID());
      const response = await fetch(base.replace('/api/v1', '') + route, {
        method: method.toUpperCase(),
        headers: { 'Content-Type': 'application/json' },
        ...(method === 'get' ? {} : { body: '{}' }),
      });
      assert.equal(response.status, 401, `${method} ${path}`);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      checked++;
    }
  }
  assert.ok(checked >= 35, `Unexpected operation inventory ${checked}`);
});
test('cross-owner IDs cannot read, mutate or delete goals, journals, events, records, imports or plans', async () => {
  const a = await register(),
    b = await register();
  const goal = await db.learningGoal.create({
    data: {
      ownerId: b.id,
      title: 'Private B',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
    },
  });
  const event = await db.calendarEvent.create({
    data: {
      ownerId: b.id,
      title: 'Private B event',
      category: 'class',
      date: new Date('2026-10-20'),
      start: '08:00',
      end: '09:00',
      timezone: 'Asia/Ho_Chi_Minh',
    },
  });
  const record = await db.studentCourseRecord.create({
    data: {
      ownerId: b.id,
      courseCode: 'TEST',
      courseName: 'Private B course',
      credits: 4,
      grade: 8,
      semester: 'test',
    },
  });
  const imported = await db.timetableImport.create({
    data: {
      ownerId: b.id,
      digest: randomBytes(32).toString('hex'),
      fileName: 'synthetic.xlsx',
      periodMinutes: 45,
      sections: JSON.parse(
        JSON.stringify(await parseTimetable(await sectionGroupFixture(), 45)),
      ),
    },
  });
  const plan = await db.registrationPlan.create({
    data: {
      ownerId: b.id,
      title: 'Private B plan',
      sections: [{ eventId: event.id }],
    },
  });
  const attempts: [string, string, unknown?][] = [
    ['GET', `/goals/${goal.id}`],
    ['PATCH', `/goals/${goal.id}`, { title: 'Stolen' }],
    ['DELETE', `/goals/${goal.id}`],
    ['GET', `/goals/${goal.id}/entries?from=2026-10-01&to=2026-10-31`],
    ['PUT', `/goals/${goal.id}/checkins/2026-10-20`],
    ['DELETE', `/goals/${goal.id}/checkins/2026-10-20`],
    ['PATCH', `/goals/${goal.id}/journal/2026-10-20`, { note: 'Stolen' }],
    ['GET', `/events/${event.id}`],
    ['PATCH', `/events/${event.id}`, { title: 'Stolen' }],
    ['DELETE', `/events/${event.id}`],
    ['PUT', `/events/${event.id}/exceptions/2026-10-20`, { cancelled: true }],
    ['DELETE', `/events/${event.id}/exceptions/2026-10-20`],
    [
      'PUT',
      `/academic/records/${record.id}`,
      {
        courseCode: 'TEST',
        courseName: 'Stolen',
        credits: 4,
        grade: 10,
        semester: 'test',
      },
    ],
    ['DELETE', `/academic/records/${record.id}`],
    ['GET', `/timetable-imports/${imported.id}`],
    ['GET', `/registration-plans/${plan.id}/confirmation-impact`],
    ['POST', `/registration-plans/${plan.id}/revoke-confirmation`, {}],
    ['DELETE', `/registration-plans/${plan.id}`, {}],
  ];
  for (const [method, path, body] of attempts) {
    const response = await fetch(base + path, {
      method,
      headers: {
        cookie: a.cookie,
        'X-CSRF-Token': a.csrf,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    assert.equal(response.status, 404, `${method} ${path}`);
    assert.ok(!(await response.text()).includes('Private B'));
  }
  assert.equal(
    (await db.learningGoal.findUniqueOrThrow({ where: { id: goal.id } })).title,
    'Private B',
  );
  assert.equal(
    (await db.calendarEvent.findUniqueOrThrow({ where: { id: event.id } }))
      .title,
    'Private B event',
  );
  assert.equal(
    Number(
      (
        await db.studentCourseRecord.findUniqueOrThrow({
          where: { id: record.id },
        })
      ).grade,
    ),
    8,
  );
  assert.equal(
    await db.goalDailyEntry.count({ where: { goalId: goal.id } }),
    0,
  );
  assert.equal(await db.registrationPlan.count({ where: { id: plan.id } }), 1);
});
