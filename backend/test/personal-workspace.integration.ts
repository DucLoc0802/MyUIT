import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  defaultPreferences,
  emptyPlan,
  type PlanAttempt,
} from '../src/academic/semester-plan.rules';
let app: INestApplication, base: string;
const password = randomBytes(24).toString('hex');
const clients: { cookie: string; csrf: string; id: string; email: string }[] =
  [];
before(async () => {
  process.env.NODE_ENV = 'test';
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  for (let i = 0; i < 2; i++) {
    const email = `workspace-${randomBytes(10).toString('hex')}@example.com`;
    const r = await fetch(base + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, displayName: 'Workspace test' }),
    });
    assert.equal(r.status, 201);
    const b = await r.json();
    clients.push({
      cookie: r.headers.get('set-cookie')!.split(';')[0]!,
      csrf: b.csrfToken,
      id: b.user.id,
      email,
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
function request(
  index: number,
  path: string,
  method = 'GET',
  body?: unknown,
  csrf = true,
) {
  const c = clients[index]!;
  return fetch(base + path, {
    method,
    headers: {
      Cookie: c.cookie,
      ...(csrf ? { 'X-CSRF-Token': c.csrf } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
const attempt: PlanAttempt = {
  id: 'A-1',
  courseCode: 'TEST',
  courseName: 'Synthetic only',
  semester: 1,
  credits: 4,
  lectureCredits: 3,
  practiceCredits: 1,
  actual: 8,
  expected: 9,
  kind: 'numeric',
  result: 'unknown',
  attemptType: 'initial',
  catalogCode: null,
  programId: null,
};
test('owned personal plan validates nested inputs, handles concurrent revisions and preserves legacy records', async () => {
  assert.equal((await fetch(base + '/users/me/workspace')).status, 401);
  const initial = await (await request(0, '/users/me/workspace')).json();
  assert.equal(initial.revision, 0);
  assert.equal(initial.plan.attempts.length, 0);
  const legacy = await (
    await request(0, '/academic/records', 'POST', {
      courseCode: 'OLD',
      courseName: 'Preserved raw result',
      credits: 3,
      grade: 90,
      semester: 'Legacy term',
    })
  ).json();
  const plan = {
    ...emptyPlan(),
    attempts: [
      attempt,
      {
        ...attempt,
        id: 'A-2',
        semester: 2,
        actual: null,
        expected: 9,
        attemptType: 'improvement',
      },
    ],
  };
  assert.equal(
    (
      await request(
        0,
        '/users/me/workspace/plan',
        'PUT',
        { revision: 0, plan },
        false,
      )
    ).status,
    403,
  );
  for (const a of [
    { ...attempt, actual: 10.5 },
    { ...attempt, actual: 8.55 },
    { ...attempt, kind: 'conditional', result: 'failed' },
    { ...attempt, credits: 5 },
    { ...attempt, semester: 50 },
  ])
    assert.equal(
      (
        await request(0, '/users/me/workspace/plan', 'PUT', {
          revision: 0,
          plan: { ...emptyPlan(), attempts: [a] },
        })
      ).status,
      422,
    );
  const results = await Promise.all([
    request(0, '/users/me/workspace/plan', 'PUT', { revision: 0, plan }),
    request(0, '/users/me/workspace/plan', 'PUT', { revision: 0, plan }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const saved = await (await request(0, '/users/me/workspace')).json();
  assert.equal(saved.plan.attempts.length, 2);
  assert.equal(saved.calculation.actual.cumulativeAverage, 8);
  assert.equal(saved.calculation.projected.cumulativeAverage, 9);
  assert.equal(saved.calculation.projected.earnedCredits, 4);
  const old = await (await request(0, '/academic/records')).json();
  assert.equal(old[0].id, legacy.id);
  assert.equal(old[0].grade, '90');
  assert.equal(
    (await (await request(1, '/users/me/workspace')).json()).plan.attempts
      .length,
    0,
  );
  assert.equal(
    (await (await request(0, '/events?from=2026-10-01&to=2026-10-31')).json())
      .items.length,
    0,
  );
});
test('preferences persist and private exports exclude credentials/account identifiers while retaining recorded journals', async () => {
  const current = await (await request(0, '/users/me/workspace')).json();
  assert.equal(
    (
      await request(0, '/users/me/workspace/preferences', 'PUT', {
        revision: current.revision,
        preferences: {
          ...defaultPreferences(),
          goalReminder: false,
          reducedMotion: true,
        },
      })
    ).status,
    200,
  );
  const next = await (await request(0, '/users/me/workspace')).json();
  assert.equal(next.preferences.goalReminder, false);
  assert.equal(next.preferences.reducedMotion, true);
  assert.equal(next.plan.attempts.length, 2);
  const prisma = app.get(PrismaService),
    today = new Date('2026-10-19T00:00:00Z');
  await prisma.learningGoal.create({
    data: {
      ownerId: clients[0]!.id,
      title: '=HYPERLINK("test")',
      description: 'Recorded roadmap',
      startDate: today,
      endDate: today,
      entries: {
        create: {
          date: today,
          checkedIn: false,
          note: 'A preserved journal without check-in',
          rating: 7,
        },
      },
    },
  });
  for (const scope of ['goals', 'academic'])
    for (const format of ['json', 'md', 'csv']) {
      const r = await request(
        0,
        `/users/me/export?scope=${scope}&format=${format}&private=true`,
      );
      assert.equal(r.status, 200);
      const text = await r.text();
      assert.ok(!text.includes(clients[0]!.email));
      assert.ok(!text.includes(clients[0]!.id));
      assert.ok(!text.includes('passwordHash'));
      assert.ok(!text.includes('csrfToken'));
      if (scope === 'goals')
        assert.ok(text.includes('A preserved journal without check-in'));
      if (scope === 'goals' && format === 'csv')
        assert.ok(text.includes("'=HYPERLINK"));
    }
  const all = await (await request(0, '/users/me/export')).json();
  assert.equal(all.account.email, clients[0]!.email);
  assert.equal(all.plan.attempts.length, 2);
  assert.equal(all.legacyRecords[0].grade, '90');
  assert.ok(!JSON.stringify(all).includes(password));
  assert.equal(
    (await request(0, '/users/me/export?scope=all&format=md')).status,
    422,
  );
});
test('personal deletion requires exact confirmation/password/CSRF and deletes only the test owner data atomically', async () => {
  const prisma = app.get(PrismaService);
  await prisma.calendarEvent.create({
    data: {
      ownerId: clients[0]!.id,
      title: 'Synthetic event',
      category: 'personal',
      date: new Date('2026-10-19'),
      start: '10:00',
      end: '11:00',
      timezone: 'Asia/Ho_Chi_Minh',
      exceptions: { create: { date: new Date('2026-10-19'), cancelled: true } },
    },
  });
  await prisma.registrationPlan.create({
    data: { ownerId: clients[0]!.id, title: 'Synthetic plan', sections: [] },
  });
  await request(1, '/academic/records', 'POST', {
    courseCode: 'OTHER',
    courseName: 'Other test owner',
    credits: 3,
    grade: 7,
    semester: '1',
  });
  const endpoint = '/users/me/personal-data';
  assert.equal(
    (await request(0, endpoint, 'DELETE', { confirmation: 'DELETE', password }))
      .status,
    422,
  );
  assert.equal(
    (
      await request(0, endpoint, 'DELETE', {
        confirmation: 'XÓA DỮ LIỆU',
        password: 'wrong',
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        0,
        endpoint,
        'DELETE',
        { confirmation: 'XÓA DỮ LIỆU', password },
        false,
      )
    ).status,
    403,
  );
  assert.equal(
    await prisma.studentCourseRecord.count({
      where: { ownerId: clients[0]!.id },
    }),
    1,
  );
  assert.equal(
    (
      await request(0, endpoint, 'DELETE', {
        confirmation: 'XÓA DỮ LIỆU',
        password,
      })
    ).status,
    204,
  );
  assert.equal((await request(0, '/auth/session')).status, 200);
  const where = { ownerId: clients[0]!.id };
  for (const count of await Promise.all([
    prisma.studentCourseRecord.count({ where }),
    prisma.learningGoal.count({ where }),
    prisma.calendarEvent.count({ where }),
    prisma.registrationPlan.count({ where }),
  ]))
    assert.equal(count, 0);
  assert.equal(
    await prisma.personalWorkspace.count({
      where: { ownerId: clients[0]!.id },
    }),
    1,
  );
  assert.equal(
    await prisma.studentCourseRecord.count({
      where: { ownerId: clients[1]!.id },
    }),
    1,
  );
  const empty = await (await request(0, '/users/me/workspace')).json();
  assert.ok(empty.revision > 1);
  assert.equal(empty.plan.attempts.length, 0);
  assert.equal(
    (
      await request(0, '/users/me/workspace/plan', 'PUT', {
        revision: 1,
        plan: { ...emptyPlan(), attempts: [attempt] },
      })
    ).status,
    409,
  );
});
