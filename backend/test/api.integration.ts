import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, scrypt } from 'node:crypto';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { INestApplication } from '@nestjs/common';
import { todayIn, shift } from '../src/common/dates';
import { timetableFixture, sectionGroupFixture } from './timetable.fixture';
import { RegistrationLifecycleService } from '../src/registration-plans/lifecycle.service';
let app: INestApplication;
let prisma: PrismaService;
let base: string;
const createdUsers: string[] = [];
interface Client {
  cookie: string;
  csrf: string;
  userId: string;
  email: string;
  password: string;
}
async function request(
  path: string,
  method = 'GET',
  body?: unknown,
  client?: Client,
  csrf = true,
) {
  return fetch(base + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(client
        ? {
            Cookie: client.cookie,
            ...(csrf ? { 'X-CSRF-Token': client.csrf } : {}),
          }
        : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
async function client(): Promise<Client> {
  const email = `integration-${randomBytes(8).toString('hex')}@example.com`;
  const password = randomBytes(24).toString('hex');
  const response = await request('/auth/register', 'POST', {
    email,
    displayName: 'Integration user',
    password,
  });
  assert.equal(response.status, 201);
  const data = (await response.json()) as {
    user: { id: string };
    csrfToken: string;
  };
  createdUsers.push(data.user.id);
  return {
    cookie: response.headers.get('set-cookie')!.split(';')[0]!,
    csrf: data.csrfToken,
    userId: data.user.id,
    email,
    password,
  };
}
before(async () => {
  process.env.NODE_ENV = 'test';
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  prisma = app.get(PrismaService);
});
after(async () => {
  if (prisma)
    await prisma.user.deleteMany({ where: { id: { in: createdUsers } } });
  if (app) await app.close();
});
test('auth normalizes email, hashes passwords, rejects origin/CSRF, invalidates logout and enforces ownership', async () => {
  const a = await client(),
    b = await client();
  const stored = await prisma.user.findUniqueOrThrow({
    where: { id: a.userId },
  });
  assert.notEqual(stored.passwordHash, a.password);
  assert.match(stored.passwordHash, /^scrypt\$131072\$8\$1\$/);
  assert.equal(
    (
      await request(
        '/goals',
        'POST',
        { title: 'Test', startDate: '2026-01-01', endDate: '2026-12-31' },
        a,
        false,
      )
    ).status,
    403,
  );
  const cross = await fetch(base + '/auth/login', {
    method: 'POST',
    headers: {
      Origin: 'https://untrusted.example',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: a.email, password: a.password }),
  });
  assert.equal(cross.status, 403);
  const login = await request('/auth/login', 'POST', {
    email: `  ${a.email.toUpperCase()}  `,
    password: a.password,
  });
  assert.equal(login.status, 200);
  const goalResponse = await request(
    '/goals',
    'POST',
    { title: 'Owned', startDate: '2026-01-01', endDate: '2026-12-31' },
    a,
  );
  assert.equal(goalResponse.status, 201);
  const goal = (await goalResponse.json()) as { id: string };
  assert.equal(
    (await request(`/goals/${goal.id}`, 'GET', undefined, b)).status,
    404,
  );
  assert.equal(
    (await request(`/goals/${goal.id}`, 'DELETE', undefined, b)).status,
    404,
  );
  assert.equal((await request('/goals')).status, 401);
  assert.equal(
    (await request('/auth/logout', 'POST', undefined, a)).status,
    204,
  );
  assert.equal(
    (await request('/auth/session', 'GET', undefined, a)).status,
    401,
  );
  const salt = randomBytes(16).toString('hex');
  const legacy = await new Promise<Buffer>((resolve, reject) =>
    scrypt(b.password, salt, 64, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
  await prisma.user.update({
    where: { id: b.userId },
    data: { passwordHash: `scrypt$${salt}$${legacy.toString('hex')}` },
  });
  assert.equal(
    (
      await request('/auth/login', 'POST', {
        email: b.email,
        password: b.password,
      })
    ).status,
    200,
  );
  assert.match(
    (await prisma.user.findUniqueOrThrow({ where: { id: b.userId } }))
      .passwordHash,
    /^scrypt\$131072\$8\$1\$/,
  );
});
test('goals CRUD validates periods; duplicate/concurrent check-ins preserve independent journal; database constraints', async () => {
  const a = await client();
  const today = todayIn('Asia/Ho_Chi_Minh');
  assert.equal(
    (
      await request(
        '/goals',
        'POST',
        { title: 'Invalid', startDate: today, endDate: shift(today, -1) },
        a,
      )
    ).status,
    422,
  );
  assert.equal(
    (
      await request(
        '/goals',
        'POST',
        {
          title: 'Unknown field',
          startDate: today,
          endDate: today,
          ownerId: a.userId,
        },
        a,
      )
    ).status,
    422,
  );
  const response = await request(
    '/goals',
    'POST',
    { title: 'Java', startDate: shift(today, -7), endDate: shift(today, 7) },
    a,
  );
  const goal = (await response.json()) as { id: string };
  const path = `/goals/${goal.id}`;
  assert.equal(
    (
      await request(
        `${path}/journal/${today}`,
        'PATCH',
        { note: 'Keep this note', rating: 8 },
        a,
      )
    ).status,
    200,
  );
  const checks = await Promise.all(
    Array.from({ length: 3 }, () =>
      request(`${path}/checkins/${today}`, 'PUT', undefined, a),
    ),
  );
  for (const check of checks) assert.equal(check.status, 200);
  await assert.rejects(
    prisma.goalDailyEntry.create({
      data: {
        goalId: goal.id,
        date: new Date(`${today}T00:00:00Z`),
        checkedIn: true,
      },
    }),
    { code: 'P2002' },
  );
  await assert.rejects(
    prisma.goalDailyEntry.create({
      data: {
        goalId: goal.id,
        date: new Date(`${shift(today, -1)}T00:00:00Z`),
        rating: 11,
      },
    }),
  );
  assert.equal((await request(path, 'PATCH', { title: null }, a)).status, 422);
  assert.equal(
    await prisma.goalDailyEntry.count({ where: { goalId: goal.id } }),
    1,
  );
  const removed = await request(
    `${path}/checkins/${today}`,
    'DELETE',
    undefined,
    a,
  );
  assert.deepEqual(await removed.json(), {
    date: today,
    checkedIn: false,
    note: 'Keep this note',
    rating: 8,
  });
  assert.equal(
    (await request(`${path}/checkins/${shift(today, 1)}`, 'PUT', undefined, a))
      .status,
    422,
  );
  assert.equal(
    (await request(`${path}/journal/${today}`, 'PATCH', { rating: 11 }, a))
      .status,
    422,
  );
  await request(path, 'PATCH', { status: 'archived' }, a);
  assert.equal(
    (await request(`${path}/checkins/${today}`, 'PUT', undefined, a)).status,
    409,
  );
  assert.equal((await request(path, 'DELETE', undefined, a)).status, 204);
  assert.equal(
    await prisma.goalDailyEntry.count({ where: { goalId: goal.id } }),
    0,
  );
});

test('owned manual completion is early/late, idempotent and serialized with daily writes; reopen preserves history', async () => {
  const a = await client(),
    b = await client();
  const today = todayIn('Asia/Ho_Chi_Minh');
  const response = await request(
    '/goals',
    'POST',
    {
      title: 'Manual completion',
      startDate: shift(today, -4),
      endDate: shift(today, 20),
      reminder: true,
    },
    a,
  );
  assert.equal(response.status, 201);
  const goal = (await response.json()) as { id: string };
  const path = `/goals/${goal.id}`;
  await request(
    `${path}/journal/${today}`,
    'PATCH',
    { note: 'Keep history', rating: 9 },
    a,
  );
  await request(`${path}/checkins/${today}`, 'PUT', undefined, a);
  for (const status of ['completed', 'active'])
    assert.equal((await request(path, 'PATCH', { status }, b)).status, 404);
  assert.equal(
    (await request(path, 'PATCH', { status: 'completed' }, a, false)).status,
    403,
  );
  // Canceling a dialog sends no request: reading an active goal cannot complete it.
  assert.equal(
    (
      (await (await request(path, 'GET', undefined, a)).json()) as {
        status: string;
      }
    ).status,
    'active',
  );
  const first = await request(path, 'PATCH', { status: 'completed' }, a);
  assert.equal(first.status, 200);
  const completed = (await first.json()) as {
    status: string;
    completedAt: string;
    reminder: boolean;
    startDate: string;
    endDate: string;
    entries: unknown[];
    statistics: {
      currentStreak: number;
      totalStudyDays: number;
      asOfDate: string;
    };
  };
  assert.equal(completed.status, 'completed');
  assert.ok(Number.isFinite(Date.parse(completed.completedAt)));
  assert.equal(completed.endDate, shift(today, 20));
  assert.equal(completed.reminder, false);
  assert.equal(completed.statistics.currentStreak, 1);
  assert.equal(completed.statistics.totalStudyDays, 1);
  assert.equal(completed.statistics.asOfDate, today);
  assert.deepEqual(completed.entries, [
    { date: today, checkedIn: true, note: 'Keep history', rating: 9 },
  ]);
  const duplicates = await Promise.all(
    Array.from({ length: 3 }, () =>
      request(path, 'PATCH', { status: 'completed', reminder: true }, a),
    ),
  );
  for (const result of duplicates) {
    assert.equal(result.status, 200);
    const value = (await result.json()) as typeof completed;
    assert.equal(value.completedAt, completed.completedAt);
    assert.equal(value.reminder, false);
    assert.deepEqual(value.entries, completed.entries);
  }
  for (const [suffix, method, body] of [
    [`checkins/${today}`, 'PUT', undefined],
    [`checkins/${today}`, 'DELETE', undefined],
    [`journal/${today}`, 'PATCH', { note: 'No overwrite' }],
  ] as const)
    assert.equal(
      (await request(`${path}/${suffix}`, method, body, a)).status,
      409,
    );
  assert.equal(
    (await request(path, 'PATCH', { completedAt: new Date().toISOString() }, a))
      .status,
    422,
  );
  const reopened = (await (
    await request(path, 'PATCH', { status: 'active' }, a)
  ).json()) as typeof completed;
  assert.equal(reopened.status, 'active');
  assert.equal(reopened.completedAt, null);
  assert.equal(reopened.reminder, false);
  assert.deepEqual(reopened.entries, completed.entries);
  assert.equal(
    (await request(`${path}/checkins/${today}`, 'PUT', undefined, a)).status,
    200,
  );
  const concurrent = await Promise.all([
    request(path, 'PATCH', { status: 'completed' }, a),
    request(`${path}/checkins/${shift(today, -1)}`, 'PUT', undefined, a),
  ]);
  assert.equal(concurrent[0]!.status, 200);
  assert.ok([200, 409].includes(concurrent[1]!.status));
  assert.equal(
    (await request(`${path}/checkins/${shift(today, -2)}`, 'PUT', undefined, a))
      .status,
    409,
  );
  const afterRace = (await (
    await request(path, 'GET', undefined, a)
  ).json()) as typeof completed;
  assert.equal(afterRace.status, 'completed');
  assert.equal(afterRace.entries.length, concurrent[1]!.status === 200 ? 2 : 1);
  const archived = (await (
    await request(path, 'PATCH', { status: 'archived' }, a)
  ).json()) as typeof completed;
  assert.equal(archived.completedAt, afterRace.completedAt);
  assert.deepEqual(archived.entries, afterRace.entries);
  assert.equal(
    (await request(path, 'PATCH', { status: 'completed' }, a)).status,
    409,
  );
  const lateResponse = await request(
    '/goals',
    'POST',
    {
      title: 'Past deadline',
      startDate: shift(today, -10),
      endDate: shift(today, -2),
      reminder: true,
    },
    a,
  );
  const late = (await lateResponse.json()) as {
    id: string;
    status: string;
    completedAt: string | null;
  };
  assert.equal(late.status, 'active');
  assert.equal(late.completedAt, null);
  const lateDone = (await (
    await request(`/goals/${late.id}`, 'PATCH', { status: 'completed' }, a)
  ).json()) as typeof completed;
  assert.ok(lateDone.completedAt);
  assert.equal(lateDone.endDate, shift(today, -2));
  assert.equal(lateDone.reminder, false);
  // Existing completed records have unknown actual dates; never invent one on a retry.
  const legacy = await prisma.learningGoal.create({
    data: {
      ownerId: a.userId,
      title: 'Legacy completed',
      startDate: new Date(today),
      endDate: new Date(today),
      status: 'completed',
    },
  });
  const legacyDone = (await (
    await request(`/goals/${legacy.id}`, 'PATCH', { status: 'completed' }, a)
  ).json()) as typeof completed;
  assert.equal(legacyDone.completedAt, null);
  assert.equal(legacyDone.status, 'completed');
  const snapshotDay = shift(today, -5);
  const snapshot = await prisma.learningGoal.create({
    data: {
      ownerId: a.userId,
      title: 'Frozen completed history',
      startDate: new Date(shift(today, -10)),
      endDate: new Date(shift(today, 10)),
      status: 'completed',
      completedAt: new Date(`${snapshotDay}T12:00:00Z`),
      entries: {
        create: [
          { date: new Date(snapshotDay), checkedIn: true },
          { date: new Date(shift(snapshotDay, -1)), checkedIn: true },
        ],
      },
    },
  });
  const frozen = (await (
    await request(`/goals/${snapshot.id}`, 'GET', undefined, a)
  ).json()) as typeof completed;
  assert.equal(frozen.statistics.asOfDate, snapshotDay);
  assert.equal(frozen.statistics.currentStreak, 2);
  assert.equal(frozen.statistics.totalStudyDays, 2);
});
test('weekly events, exceptions, restore, overlaps and ownership work against PostgreSQL', async () => {
  const a = await client(),
    b = await client();
  const data = {
    title: 'Manual class',
    category: 'class',
    date: '2026-10-05',
    start: '09:00',
    end: '10:00',
    weekdays: [1, 3],
    recurrenceEnd: '2026-10-14',
  };
  const created = await request('/events', 'POST', data, a);
  assert.equal(created.status, 201);
  const event = (await created.json()) as { id: string };
  const list = async () =>
    (await (
      await request(
        '/events?from=2026-10-01&to=2026-10-31',
        'GET',
        undefined,
        a,
      )
    ).json()) as {
      items: { date: string; start: string }[];
      conflicts: unknown[];
    };
  assert.equal((await list()).items.length, 4);
  assert.equal(
    (
      await request(
        `/events/${event.id}/exceptions/2026-10-07`,
        'PUT',
        { cancelled: true },
        b,
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await request(
        `/events/${event.id}/exceptions/2026-10-07`,
        'PUT',
        { cancelled: true },
        a,
      )
    ).status,
    200,
  );
  assert.equal((await list()).items.length, 3);
  await request(
    `/events/${event.id}/exceptions/2026-10-12`,
    'PUT',
    { start: '11:00', end: '12:00' },
    a,
  );
  assert.equal(
    (await list()).items.find((e) => e.date === '2026-10-12')?.start,
    '11:00',
  );
  assert.equal(
    (
      await request(
        `/events/${event.id}`,
        'PATCH',
        {
          title: 'Renamed',
          date: data.date,
          weekdays: data.weekdays,
          recurrenceEnd: data.recurrenceEnd,
        },
        a,
      )
    ).status,
    200,
  );
  assert.equal(
    (await list()).items.find((e) => e.date === '2026-10-12')?.start,
    '11:00',
  );
  await request(
    `/events/${event.id}/exceptions/2026-10-14`,
    'PUT',
    { start: '09:45' },
    a,
  );
  assert.equal(
    (await request(`/events/${event.id}`, 'PATCH', { end: '09:30' }, a)).status,
    422,
  );
  await request(
    `/events/${event.id}/exceptions/2026-10-07`,
    'DELETE',
    undefined,
    a,
  );
  assert.equal((await list()).items.length, 4);
  await request('/events', 'POST', { ...data, title: 'Overlap' }, a);
  assert.ok((await list()).conflicts.length);
  assert.equal(
    (await request('/events', 'POST', { ...data, end: '08:00' }, a)).status,
    422,
  );
  assert.equal(
    (
      await request(
        '/events?from=2026-01-01&to=2028-01-01',
        'GET',
        undefined,
        a,
      )
    ).status,
    422,
  );
});
test('academic records and profiles remain owned, analysis truthfully refuses unverified rules', async () => {
  const a = await client(),
    b = await client();
  assert.equal(
    (
      await request(
        '/academic/profile',
        'PUT',
        {
          university: 'User supplied',
          major: 'User supplied',
          admissionYear: 2026,
          curriculumVersion: 'Unverified',
        },
        a,
      )
    ).status,
    422,
  );
  const profile = (await (
    await request('/academic/profile', 'GET', undefined, a)
  ).json()) as { revision: string };
  assert.equal(
    (
      await request(
        '/academic/profile',
        'PUT',
        {
          universityId: 'uit',
          majorId: 'information-technology',
          trainingModeId: 'regular',
          admissionYear: Number(todayIn('Asia/Ho_Chi_Minh').slice(0, 4)),
          specializationId: '',
          programId: '',
          currentSemesterId: '',
          revision: profile.revision,
        },
        a,
      )
    ).status,
    200,
  );
  const created = await request(
    '/academic/records',
    'POST',
    {
      courseCode: 'USER-001',
      courseName: 'Personal record',
      credits: 3,
      grade: 8.5,
      semester: 'User semester',
    },
    a,
  );
  assert.equal(created.status, 201);
  const record = (await created.json()) as { id: string; credits: string };
  assert.equal(record.credits, '3');
  assert.equal(
    (await request(`/academic/records/${record.id}`, 'DELETE', undefined, b))
      .status,
    404,
  );
  const result = (await (
    await request('/academic/analyses', 'POST', undefined, a)
  ).json()) as { status: string; missing: string[]; findings: unknown[] };
  assert.equal(result.status, 'insufficient_data');
  assert.ok(result.missing.includes('verified_grade_regulations'));
  assert.deepEqual(result.findings, []);
  await request('/academic/profile', 'DELETE', undefined, a);
  assert.equal(
    (
      (await (
        await request('/academic/records', 'GET', undefined, a)
      ).json()) as unknown[]
    ).length,
    1,
  );
});
test('plans warn about conflicts and cannot confirm conflicting selections; importer advertises the supplied sample', async () => {
  const a = await client();
  const event = {
    title: 'User class',
    category: 'class',
    date: '2026-10-05',
    start: '09:00',
    end: '10:00',
  };
  const first = (await (await request('/events', 'POST', event, a)).json()) as {
    id: string;
  };
  const second = (await (
    await request('/events', 'POST', event, a)
  ).json()) as { id: string };
  const result = await request(
    '/registration-plans',
    'POST',
    { title: 'My plan', eventIds: [first.id, second.id] },
    a,
  );
  assert.equal(result.status, 201);
  const plan = (await result.json()) as {
    id: string;
    validation: { valid: boolean };
  };
  assert.equal(plan.validation.valid, false);
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}`,
        'PATCH',
        { confirmed: true },
        a,
      )
    ).status,
    422,
  );
  const capabilities = (await (
    await request('/timetable-imports/capabilities', 'GET', undefined, a)
  ).json()) as { supportedFormats: unknown[] };
  assert.deepEqual(capabilities.supportedFormats, ['.xlsx']);
});
test('UIT upload is owned and CSRF protected; preview is read-only, HT2 stays unscheduled and concurrent apply is idempotent', async () => {
  const a = await client(),
    b = await client();
  const bytes = await timetableFixture();
  async function upload(csrf = true, confirmed = 'true') {
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(bytes)]), 'synthetic-uit.xlsx');
    form.set('confirmedConventions', confirmed);
    return fetch(base + '/timetable-imports', {
      method: 'POST',
      headers: {
        Cookie: a.cookie,
        ...(csrf ? { 'X-CSRF-Token': a.csrf } : {}),
      },
      body: form,
    });
  }
  assert.equal((await upload(false)).status, 403);
  assert.equal((await upload(true, 'false')).status, 422);
  const response = await upload();
  assert.equal(response.status, 201);
  const imported = (await response.json()) as {
    id: string;
    sections: unknown[];
  };
  assert.equal(imported.sections.length, 4);
  assert.equal(
    ((await (await upload()).json()) as { id: string }).id,
    imported.id,
  );
  const codes = ['SYN001.R11', 'SYN001.R11.1', 'SYN002.R11.1'];
  const endpoint = `/timetable-imports/${imported.id}`;
  assert.equal(
    (await request(endpoint + '/preview', 'POST', { codes }, b)).status,
    404,
  );
  assert.equal(
    (await request(endpoint + '/apply', 'POST', { codes: ['SYN003.R11'] }, a))
      .status,
    422,
  );
  const preview = (await (
    await request(endpoint + '/preview', 'POST', { codes }, a)
  ).json()) as {
    occurrences: unknown[];
    unresolved: string[];
    conflictCheckComplete: boolean;
    missingTheory: unknown[];
  };
  assert.equal(preview.occurrences.length, 13);
  assert.deepEqual(preview.unresolved, ['SYN002.R11.1']);
  assert.equal(preview.conflictCheckComplete, false);
  assert.equal(preview.missingTheory.length, 1);
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    0,
  );
  await prisma.calendarEvent.create({
    data: {
      ownerId: a.userId,
      title: 'Synthetic prior-day timezone overlap',
      category: 'personal',
      date: new Date('2026-09-07'),
      start: '20:00',
      end: '20:30',
      timezone: 'America/Los_Angeles',
    },
  });
  const conflicting = (await (
    await request(endpoint + '/preview', 'POST', { codes }, a)
  ).json()) as { conflicts: unknown[] };
  assert.equal(conflicting.conflicts.length, 1);
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    1,
  );
  assert.equal(
    (await request(endpoint + '/apply', 'POST', { codes }, a)).status,
    422,
  );
  const completeCodes = ['SYN001.R11', 'SYN001.R11.1'];
  const saves = await Promise.all([
    request(endpoint + '/apply', 'POST', { codes: completeCodes }, a),
    request(endpoint + '/apply', 'POST', { codes: completeCodes }, a),
  ]);
  assert.ok(saves.every((r) => r.status === 200));
  const results = (await Promise.all(saves.map((r) => r.json()))) as {
    createdEvents: number;
  }[];
  assert.equal(
    results.reduce((sum, r) => sum + r.createdEvents, 0),
    13,
  );
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    14,
  );
  const importedEvent = await prisma.calendarEvent.findFirstOrThrow({
    where: { ownerId: a.userId, category: 'class' },
  });
  await request(`/events/${importedEvent.id}`, 'DELETE', undefined, a);
  const retried = (await (
    await request(endpoint + '/apply', 'POST', { codes: completeCodes }, a)
  ).json()) as { createdEvents: number };
  assert.equal(retried.createdEvents, 0);
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    13,
  );
  const latest = (await (
    await request('/timetable-imports/latest', 'GET', undefined, a)
  ).json()) as { selectedCodes: string[] };
  assert.equal(latest.selectedCodes.length, 2);
  assert.equal(
    await (
      await request('/timetable-imports/latest', 'GET', undefined, b)
    ).text(),
    '',
  );
});
test('imported plans save without calendar writes, retain HT2, enforce ownership, update drafts and atomically attest a registered subset', async () => {
  const a = await client(),
    b = await client();
  const form = new FormData();
  form.set(
    'file',
    new Blob([new Uint8Array(await timetableFixture())]),
    'synthetic-planner.xlsx',
  );
  form.set('confirmedConventions', 'true');
  const uploaded = await fetch(base + '/timetable-imports', {
    method: 'POST',
    headers: { Cookie: a.cookie, 'X-CSRF-Token': a.csrf },
    body: form,
  });
  assert.equal(uploaded.status, 201);
  const imported = (await uploaded.json()) as { id: string };
  assert.equal(
    (await request(`/timetable-imports/${imported.id}`, 'GET', undefined, b))
      .status,
    404,
  );
  assert.equal(
    (
      await request(
        `/timetable-imports/${imported.id}/schedule`,
        'GET',
        undefined,
        b,
      )
    ).status,
    404,
  );
  const schedule = (await (
    await request(
      `/timetable-imports/${imported.id}/schedule`,
      'GET',
      undefined,
      a,
    )
  ).json()) as { occurrences: unknown[] };
  assert.equal(schedule.occurrences.length, 13);
  const dto = {
    title: 'Prospective imported plan',
    importId: imported.id,
    codes: ['SYN001.R11', 'SYN001.R11.1', 'SYN002.R11.1'],
  };
  assert.equal(
    (await request('/registration-plans/imported', 'POST', dto, b)).status,
    404,
  );
  assert.equal(
    (
      await request(
        '/registration-plans/imported',
        'POST',
        { ...dto, title: '   ' },
        a,
      )
    ).status,
    422,
  );
  const savedResponse = await request(
    '/registration-plans/imported',
    'POST',
    dto,
    a,
  );
  assert.equal(savedResponse.status, 201);
  const saved = (await savedResponse.json()) as { id: string };
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    0,
  );
  const listed = (await (
    await request('/registration-plans', 'GET', undefined, a)
  ).json()) as {
    source: string;
    importId: string;
    registeredCodes: string[];
  }[];
  assert.equal(listed[0]?.source, 'imported');
  assert.equal(listed[0]?.importId, imported.id);
  assert.deepEqual(listed[0]?.registeredCodes, []);
  assert.equal(
    (
      await request(
        `/registration-plans/imported/${saved.id}`,
        'PATCH',
        { ...dto, title: 'Revised' },
        a,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request(`/registration-plans/imported/${saved.id}`, 'PATCH', dto, b))
      .status,
    404,
  );
  assert.equal(
    (
      await request(
        `/registration-plans/${saved.id}`,
        'PATCH',
        { confirmed: true },
        a,
      )
    ).status,
    422,
  );
  const confirm = `/registration-plans/${saved.id}/registered-sections`;
  assert.equal(
    (
      await request(
        confirm,
        'POST',
        { codes: ['SYN001.R11'], attested: false },
        a,
      )
    ).status,
    422,
  );
  assert.equal(
    (
      await request(
        confirm,
        'POST',
        { codes: ['SYN003.R11'], attested: true },
        a,
      )
    ).status,
    422,
  );
  assert.equal(
    (
      await request(
        confirm,
        'POST',
        { codes: ['SYN001.R11'], attested: true },
        b,
      )
    ).status,
    404,
  );
  const responses = await Promise.all([
    request(
      confirm,
      'POST',
      { codes: ['SYN001.R11', 'SYN001.R11.1'], attested: true },
      a,
    ),
    request(
      confirm,
      'POST',
      { codes: ['SYN001.R11', 'SYN001.R11.1'], attested: true },
      a,
    ),
  ]);
  assert.ok(responses.every((r) => r.status === 200));
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    13,
  );
  const partial = await prisma.registrationPlan.findUniqueOrThrow({
    where: { id: saved.id },
  });
  assert.equal(partial.confirmed, false);
  assert.equal(
    (await request(`/registration-plans/imported/${saved.id}`, 'PATCH', dto, a))
      .status,
    422,
  );
  assert.equal(
    (
      await request(
        confirm,
        'POST',
        { codes: ['SYN002.R11.1'], attested: true },
        a,
      )
    ).status,
    422,
  );
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    13,
  );
  const after = (await (
    await request('/registration-plans', 'GET', undefined, a)
  ).json()) as { registeredCodes: string[] }[];
  assert.deepEqual(after[0]?.registeredCodes.sort(), [
    'SYN001.R11',
    'SYN001.R11.1',
  ]);
});
test('source parent validation allows incomplete drafts but rejects invalid, missing, duplicate and cross-course combinations on every confirmation path', async () => {
  const a = await client(),
    b = await client();
  const form = new FormData();
  form.set(
    'file',
    new Blob([new Uint8Array(await sectionGroupFixture())]),
    'synthetic-groups.xlsx',
  );
  form.set('confirmedConventions', 'true');
  const response = await fetch(base + '/timetable-imports', {
    method: 'POST',
    headers: { Cookie: a.cookie, 'X-CSRF-Token': a.csrf },
    body: form,
  });
  assert.equal(response.status, 201);
  const imported = (await response.json()) as {
    id: string;
    sections: {
      code: string;
      parentClassCode: string;
      practiceRequired: boolean;
    }[];
  };
  assert.equal(
    imported.sections.find((s) => s.code === 'PAIR001.R11.1')?.parentClassCode,
    'PAIR001.R11',
  );
  assert.equal(
    imported.sections.find((s) => s.code === 'PAIR001.R11')?.practiceRequired,
    true,
  );
  assert.equal(
    imported.sections.find((s) => s.code === 'ONLY001.R11')?.practiceRequired,
    false,
  );
  const endpoint = `/timetable-imports/${imported.id}`;
  for (const codes of [
    ['PAIR001.R11'],
    ['PAIR001.R11', 'PAIR001.R12.1'],
    ['PAIR001.R11', 'PAIR001.R110.1'],
    ['PAIR001.R11', 'PAIR001.R11.1', 'PAIR001.R11.2'],
    ['BAD001.R11', 'BAD001.R11.1'],
    ['PAIR001.R11', 'PAIR001.R11.3'],
  ]) {
    const preview = await request(endpoint + '/preview', 'POST', { codes }, a);
    assert.equal(preview.status, 200);
    const value = (await preview.json()) as {
      sectionValidation: { valid: boolean; issues: unknown[] };
    };
    assert.equal(value.sectionValidation.valid, false);
    assert.ok(value.sectionValidation.issues.length);
    const draft = await request(
      '/registration-plans/imported',
      'POST',
      { title: 'Incomplete source draft', importId: imported.id, codes },
      a,
    );
    assert.equal(draft.status, 201);
    const plan = (await draft.json()) as {
      id: string;
      validation: { valid: boolean };
    };
    assert.equal(plan.validation.valid, false);
    assert.equal(
      (
        await request(
          `/registration-plans/${plan.id}/registered-sections`,
          'POST',
          { codes, attested: true },
          a,
        )
      ).status,
      422,
    );
    assert.equal(
      (await request(endpoint + '/apply', 'POST', { codes }, a)).status,
      422,
    );
  }
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    0,
  );
  assert.equal(
    (
      await request(
        endpoint + '/preview',
        'POST',
        { codes: ['PAIR001.R11', 'PAIR001.R11'] },
        a,
      )
    ).status,
    422,
  );
  const codes = ['PAIR001.R11', 'PAIR001.R11.1'];
  const preview = (await (
    await request(endpoint + '/preview', 'POST', { codes }, a)
  ).json()) as {
    sectionValidation: {
      valid: boolean;
      creditSummary: {
        complete: boolean;
        courses: { credits: null; components: unknown[] }[];
      };
    };
  };
  assert.equal(preview.sectionValidation.valid, true);
  assert.equal(preview.sectionValidation.creditSummary.complete, false);
  assert.equal(
    preview.sectionValidation.creditSummary.courses[0]?.credits,
    null,
  );
  const draft = (await (
    await request(
      '/registration-plans/imported',
      'POST',
      { title: 'Valid pair', importId: imported.id, codes },
      a,
    )
  ).json()) as { id: string };
  const confirm = `/registration-plans/${draft.id}/registered-sections`;
  assert.equal(
    (await request(confirm, 'POST', { codes, attested: true }, b)).status,
    404,
  );
  assert.equal(
    (await request(confirm, 'POST', { codes, attested: true }, a, false))
      .status,
    403,
  );
  assert.equal(
    (
      await request(
        confirm,
        'POST',
        { codes: ['PAIR001.R11'], attested: true },
        a,
      )
    ).status,
    422,
  );
  assert.equal(
    (await request(confirm, 'POST', { codes, attested: true }, a)).status,
    200,
  );
  assert.equal(
    (await request(confirm, 'POST', { codes, attested: true }, a)).status,
    200,
  );
  const events = await prisma.calendarEvent.findMany({
    where: { ownerId: a.userId },
  });
  assert.equal(events.length, 10);
  const theoryEvent = events.find((e) => e.title.startsWith('PAIR001.R11 ·'))!;
  const manual = (await (
    await request(
      '/registration-plans',
      'POST',
      { title: 'Imported event subset', eventIds: [theoryEvent.id] },
      a,
    )
  ).json()) as { id: string; validation: { valid: boolean } };
  assert.equal(manual.validation.valid, false);
  assert.equal(
    (
      await request(
        `/registration-plans/${manual.id}`,
        'PATCH',
        { confirmed: true },
        a,
      )
    ).status,
    422,
  );
  const only = (await (
    await request(
      '/registration-plans/imported',
      'POST',
      { title: 'Lecture only', importId: imported.id, codes: ['ONLY001.R11'] },
      a,
    )
  ).json()) as { id: string };
  assert.equal(
    (
      await request(
        `/registration-plans/${only.id}/registered-sections`,
        'POST',
        { codes: ['ONLY001.R11'], attested: true },
        a,
      )
    ).status,
    200,
  );
  const saved = (await (
    await request('/registration-plans', 'GET', undefined, a)
  ).json()) as { validation: { valid: boolean } }[];
  assert.ok(saved.some((s) => !s.validation.valid));
});

test('calendar exposes owned source metadata without title guessing, regenerating dates or overwriting edited events', async () => {
  const a = await client(),
    b = await client();
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(await sectionGroupFixture())]),
    'synthetic-groups.xlsx',
  );
  form.append('confirmedConventions', 'true');
  const upload = await fetch(base + '/timetable-imports', {
    method: 'POST',
    headers: { Cookie: a.cookie, 'X-CSRF-Token': a.csrf },
    body: form,
  });
  assert.equal(upload.status, 201);
  const imported = (await upload.json()) as { id: string };
  assert.equal(
    (
      await request(
        `/timetable-imports/${imported.id}/apply`,
        'POST',
        { codes: ['PAIR001.R11', 'PAIR001.R11.1'] },
        a,
      )
    ).status,
    200,
  );
  const listed = (await (
    await request('/events?from=2026-09-01&to=2026-10-31', 'GET', undefined, a)
  ).json()) as {
    items: {
      id: string;
      title: string;
      date: string;
      start: string;
      location: string;
      importedClass?: {
        code: string;
        component: string;
        periods: number[];
        lecturer: string;
        sourceDate: string;
      };
    }[];
  };
  assert.equal(listed.items.length, 10);
  const practice = listed.items.find(
    (e) => e.importedClass?.component === 'practice',
  )!;
  assert.equal(practice.importedClass?.code, 'PAIR001.R11.1');
  assert.deepEqual(practice.importedClass?.periods, [1, 2, 3, 4, 5]);
  assert.equal(practice.importedClass?.lecturer, 'Synthetic lecturer');
  const changed = await request(
    `/events/${practice.id}`,
    'PATCH',
    {
      title: 'Personal override',
      date: '2026-10-18',
      start: '18:00',
      end: '20:00',
      location: 'New room',
    },
    a,
  );
  assert.equal(changed.status, 200);
  const current = (await (
    await request(`/events/${practice.id}`, 'GET', undefined, a)
  ).json()) as {
    title: string;
    date: string;
    start: string;
    location: string;
    importedClass: { code: string; sourceDate: string; start: string };
  };
  assert.equal(current.title, 'Personal override');
  assert.equal(current.date.slice(0, 10), '2026-10-18');
  assert.equal(current.start, '18:00');
  assert.equal(current.location, 'New room');
  assert.equal(current.importedClass.code, 'PAIR001.R11.1');
  assert.equal(current.importedClass.sourceDate, practice.date);
  assert.equal(current.importedClass.start, '07:30');
  assert.equal(
    (await request(`/events/${practice.id}`, 'GET', undefined, b)).status,
    404,
  );
  const foreign = (await (
    await request('/events?from=2026-09-01&to=2026-10-31', 'GET', undefined, b)
  ).json()) as { items: unknown[] };
  assert.equal(foreign.items.length, 0);
  const fake = await request(
    '/events',
    'POST',
    {
      title: practice.title,
      category: 'class',
      date: '2026-10-14',
      start: '07:30',
      end: '09:45',
      location: 'Manual',
    },
    a,
  );
  assert.equal(fake.status, 201);
  const manual = (await fake.json()) as { id: string };
  const rawManual = (await (
    await request(`/events/${manual.id}`, 'GET', undefined, a)
  ).json()) as { importedClass?: unknown };
  assert.equal(rawManual.importedClass, undefined);
  assert.equal(
    (
      await request(
        `/events/${manual.id}`,
        'PATCH',
        { importedClass: { code: 'FORGED.R11' } },
        a,
      )
    ).status,
    422,
  );
  const future = (await (
    await request('/events?from=2026-11-01&to=2026-11-30', 'GET', undefined, a)
  ).json()) as { items: unknown[] };
  assert.equal(future.items.length, 0);
  assert.equal(
    (await request(`/events/${practice.id}`, 'DELETE', undefined, a)).status,
    204,
  );
  const afterDelete = (await (
    await request('/events?from=2026-09-01&to=2026-10-31', 'GET', undefined, a)
  ).json()) as { items: { id: string }[] };
  assert.equal(
    afterDelete.items.some((e) => e.id === practice.id),
    false,
  );
});

async function lifecycleSetup(a: Client) {
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(await sectionGroupFixture())]),
    'lifecycle-synthetic.xlsx',
  );
  form.append('confirmedConventions', 'true');
  const response = await fetch(base + '/timetable-imports', {
    method: 'POST',
    headers: { Cookie: a.cookie, 'X-CSRF-Token': a.csrf },
    body: form,
  });
  assert.equal(response.status, 201);
  const source = (await response.json()) as { id: string };
  const pair = ['PAIR001.R11', 'PAIR001.R11.1'];
  const create = async (codes = pair, title = 'Lifecycle plan') => {
    const result = await request(
      '/registration-plans/imported',
      'POST',
      { importId: source.id, title, codes },
      a,
    );
    assert.equal(result.status, 201);
    return (await result.json()) as { id: string };
  };
  const attest = async (planId: string, codes = pair) => {
    const result = await request(
      `/registration-plans/${planId}/registered-sections`,
      'POST',
      { codes, attested: true },
      a,
    );
    assert.equal(result.status, 200, await result.clone().text());
    return (await result.json()) as { createdEvents: number };
  };
  const impact = async (planId: string, scope = 'revoke', groupId?: string) => {
    const result = await request(
      `/registration-plans/${planId}/confirmation-impact?scope=${scope}${groupId ? '&groupId=' + groupId : ''}`,
      'GET',
      undefined,
      a,
    );
    assert.equal(result.status, 200);
    return (await result.json()) as {
      revision: string;
      confirmedGroups: number;
      calendarSeries: number;
      sharedSeries: number;
      removableSeries: number;
      groups: { id: string; parentClassCode: string; codes: string[] }[];
    };
  };
  const body = (
    preview: { revision: string },
    calendarAction: 'keep' | 'remove',
    groupId?: string,
  ) => ({
    calendarAction,
    acknowledged: true,
    expectedRevision: preview.revision,
    ...(groupId ? { groupId } : {}),
  });
  return { source, pair, create, attest, impact, body };
}

test('confirmation lifecycle keeps or removes exact groups, preserves cancellations/edits, rejects stale requests and reconfirms idempotently', async () => {
  const a = await client(),
    b = await client(),
    f = await lifecycleSetup(a);
  const codes = [...f.pair, 'ONLY001.R11'];
  const plan = await f.create(codes);
  await f.attest(plan.id, codes);
  const personal = await request(
    '/events',
    'POST',
    {
      title: 'Unrelated personal',
      category: 'personal',
      date: '2026-09-09',
      start: '21:00',
      end: '22:00',
    },
    a,
  );
  assert.equal(personal.status, 201);
  const all = await f.impact(plan.id);
  assert.equal(all.confirmedGroups, 2);
  assert.equal(all.calendarSeries, 15);
  const groupId = all.groups.find(
    (g) => g.parentClassCode === 'PAIR001.R11',
  )!.id;
  let preview = await f.impact(plan.id, 'revoke', groupId);
  assert.equal(preview.calendarSeries, 10);
  const events = await prisma.calendarEvent.findMany({
    where: { ownerId: a.userId, importedBinding: { code: 'PAIR001.R11.1' } },
  });
  const practice = events[0]!;
  assert.equal(
    (await request(`/events/${practice.id}`, 'DELETE', undefined, a)).status,
    409,
  );
  assert.equal(
    (
      await request(
        `/events/${practice.id}/exceptions/${practice.date.toISOString().slice(0, 10)}`,
        'PUT',
        { cancelled: true },
        a,
      )
    ).status,
    200,
  );
  const cancelled = (await (
    await request('/events?from=2026-09-01&to=2026-10-31', 'GET', undefined, a)
  ).json()) as { items: unknown[]; cancelledOccurrences: { id: string }[] };
  assert.equal(cancelled.cancelledOccurrences.length, 1);
  assert.equal((await f.impact(plan.id)).confirmedGroups, 2);
  assert.equal(
    (
      await request(
        `/events/${practice.id}/exceptions/${practice.date.toISOString().slice(0, 10)}`,
        'DELETE',
        undefined,
        a,
      )
    ).status,
    204,
  );
  assert.equal(
    (
      await request(
        `/events/${practice.id}`,
        'PATCH',
        {
          title: 'Edited retained class',
          start: '18:00',
          end: '20:00',
          location: 'Edited room',
        },
        a,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        f.body(preview, 'keep', groupId),
        a,
      )
    ).status,
    409,
  );
  preview = await f.impact(plan.id, 'revoke', groupId);
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/confirmation-impact`,
        'GET',
        undefined,
        b,
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        f.body(preview, 'keep', groupId),
        b,
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        f.body(preview, 'keep', groupId),
        a,
        false,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        { groupId },
        a,
      )
    ).status,
    422,
  );
  const keepBody = f.body(preview, 'keep', groupId);
  const keep = await request(
    `/registration-plans/${plan.id}/revoke-confirmation`,
    'POST',
    keepBody,
    a,
  );
  assert.equal(keep.status, 200);
  assert.equal(
    ((await keep.json()) as { keptCalendarSeries: number }).keptCalendarSeries,
    10,
  );
  const retained = (await (
    await request(`/events/${practice.id}`, 'GET', undefined, a)
  ).json()) as {
    title: string;
    location: string;
    importedClass: { confirmation: { state: string } };
  };
  assert.equal(retained.title, 'Edited retained class');
  assert.equal(retained.location, 'Edited room');
  assert.equal(retained.importedClass.confirmation.state, 'retained');
  assert.equal((await f.impact(plan.id)).confirmedGroups, 1);
  assert.equal((await f.attest(plan.id)).createdEvents, 0);
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        keepBody,
        a,
      )
    ).status,
    409,
  );
  const removeBody = f.body(
    await f.impact(plan.id, 'revoke', groupId),
    'remove',
    groupId,
  );
  const concurrent = await Promise.all([
    request(
      `/registration-plans/${plan.id}/revoke-confirmation`,
      'POST',
      removeBody,
      a,
    ),
    request(
      `/registration-plans/${plan.id}/revoke-confirmation`,
      'POST',
      removeBody,
      a,
    ),
  ]);
  assert.ok(concurrent.every((r) => r.status === 200));
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    6,
  );
  assert.equal((await f.attest(plan.id)).createdEvents, 10);
  const reset = f.body(await f.impact(plan.id), 'remove');
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        reset,
        a,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        reset,
        a,
      )
    ).status,
    200,
  );
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    1,
  );
  const cleared = await prisma.registrationPlan.findUniqueOrThrow({
    where: { id: plan.id },
  });
  assert.equal(cleared.confirmed, false);
  assert.equal((cleared.sections as { registered: boolean }[]).length, 3);
  assert.ok(
    (cleared.sections as { registered: boolean }[]).every((s) => !s.registered),
  );
  assert.equal(
    (
      await request(
        `/registration-plans/imported/${plan.id}`,
        'PATCH',
        {
          title: 'Editable after reset',
          importId: f.source.id,
          codes: ['ONLY001.R11'],
        },
        a,
      )
    ).status,
    200,
  );
});

test('shared confirmations and legacy drafts protect schedules; plan deletion requires explicit keep/remove and never deletes manual or prospective events', async () => {
  const a = await client(),
    f = await lifecycleSetup(a),
    first = await f.create(),
    second = await f.create();
  await f.attest(first.id);
  await f.attest(second.id);
  let preview = await f.impact(first.id);
  assert.equal(preview.sharedSeries, 10);
  assert.equal(preview.removableSeries, 0);
  assert.equal(
    (
      await request(
        `/registration-plans/${first.id}/revoke-confirmation`,
        'POST',
        f.body(preview, 'remove'),
        a,
      )
    ).status,
    200,
  );
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    10,
  );
  assert.equal((await f.impact(second.id)).confirmedGroups, 1);
  assert.equal(
    (await request(`/registration-plans/${first.id}`, 'DELETE', undefined, a))
      .status,
    204,
  );
  preview = await f.impact(second.id, 'delete');
  assert.equal(
    (await request(`/registration-plans/${second.id}`, 'DELETE', undefined, a))
      .status,
    422,
  );
  assert.equal(
    (
      await request(
        `/registration-plans/${second.id}`,
        'DELETE',
        f.body(preview, 'keep'),
        a,
      )
    ).status,
    204,
  );
  const persisted = await prisma.calendarEvent.findFirstOrThrow({
    where: { ownerId: a.userId },
  });
  const metadata = (await (
    await request(`/events/${persisted.id}`, 'GET', undefined, a)
  ).json()) as {
    importedClass: { confirmation: { state: string; groups: unknown[] } };
  };
  assert.equal(metadata.importedClass.confirmation.state, 'retained');
  assert.equal(metadata.importedClass.confirmation.groups.length, 0);
  const third = await f.create();
  assert.equal((await f.attest(third.id)).createdEvents, 0);
  assert.equal(
    (
      await request(
        `/timetable-imports/${f.source.id}/apply`,
        'POST',
        { codes: ['ONLY001.R11'] },
        a,
      )
    ).status,
    200,
  );
  const manual = await request(
    '/events',
    'POST',
    {
      title: persisted.title,
      date: '2026-09-09',
      start: '21:00',
      end: '22:00',
      category: 'class',
    },
    a,
  );
  assert.equal(manual.status, 201);
  const legacy = await request(
    '/registration-plans',
    'POST',
    { title: 'Legacy draft reference', eventIds: [persisted.id] },
    a,
  );
  assert.equal(legacy.status, 201);
  const legacyId = ((await legacy.json()) as { id: string }).id;
  preview = await f.impact(third.id, 'delete');
  assert.equal(preview.sharedSeries, 1);
  assert.equal(preview.removableSeries, 9);
  assert.equal(
    (
      await request(
        `/registration-plans/${third.id}`,
        'DELETE',
        f.body(preview, 'remove'),
        a,
      )
    ).status,
    204,
  );
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    7,
  );
  assert.equal(
    (await request(`/registration-plans/${legacyId}`, 'DELETE', undefined, a))
      .status,
    204,
  );
  assert.equal(
    (await request(`/events/${persisted.id}`, 'DELETE', undefined, a)).status,
    204,
  );
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    6,
  );
});

test('legacy reconciliation preserves missing/edited data and a failed linked deletion rolls back flags and associations', async () => {
  const a = await client(),
    f = await lifecycleSetup(a);
  assert.equal(
    (
      await request(
        `/timetable-imports/${f.source.id}/apply`,
        'POST',
        { codes: f.pair },
        a,
      )
    ).status,
    200,
  );
  const originals = await prisma.calendarEvent.findMany({
    where: { ownerId: a.userId },
  });
  await prisma.calendarEvent.delete({ where: { id: originals[0]!.id } });
  await prisma.calendarEvent.update({
    where: { id: originals[1]!.id },
    data: { location: 'Legacy edited room' },
  });
  const plan = await prisma.registrationPlan.create({
    data: {
      ownerId: a.userId,
      title: 'Legacy flags',
      confirmed: true,
      sections: f.pair.map((code) => ({
        kind: 'imported',
        importId: f.source.id,
        code,
        title: code,
        registered: true,
      })),
    },
  });
  const lifecycle = app.get(RegistrationLifecycleService);
  await lifecycle.reconcileLegacy();
  await lifecycle.reconcileLegacy();
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    9,
  );
  const summary = await lifecycle.summary(a.userId, plan.id);
  assert.equal(summary.confirmedGroups, 1);
  assert.equal(summary.groups[0]!.missingSeries, 1);
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        f.body(await f.impact(plan.id), 'keep'),
        a,
      )
    ).status,
    200,
  );
  assert.equal((await f.attest(plan.id)).createdEvents, 1);
  assert.equal(
    (
      await prisma.calendarEvent.findUniqueOrThrow({
        where: { id: originals[1]!.id },
      })
    ).location,
    'Legacy edited room',
  );
  const guard = 'LifecycleTestGuard_' + randomBytes(5).toString('hex');
  await prisma.$executeRawUnsafe(
    `CREATE TABLE "${guard}" ("eventId" UUID REFERENCES "CalendarEvent"("id") ON DELETE RESTRICT)`,
  );
  try {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "${guard}" ("eventId") VALUES ($1::uuid)`,
      originals[1]!.id,
    );
    const body = f.body(await f.impact(plan.id), 'remove');
    assert.equal(
      (
        await request(
          `/registration-plans/${plan.id}/revoke-confirmation`,
          'POST',
          body,
          a,
        )
      ).status,
      500,
    );
    assert.equal(
      (
        await prisma.registrationPlan.findUniqueOrThrow({
          where: { id: plan.id },
        })
      ).confirmed,
      true,
    );
    assert.equal(
      await prisma.confirmationCalendarBinding.count({
        where: { group: { planId: plan.id, active: true } },
      }),
      10,
    );
    assert.equal(
      await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
      10,
    );
  } finally {
    await prisma.$executeRawUnsafe(`DROP TABLE "${guard}"`);
  }
  assert.equal(
    (
      await request(
        `/registration-plans/${plan.id}/revoke-confirmation`,
        'POST',
        f.body(await f.impact(plan.id), 'remove'),
        a,
      )
    ).status,
    200,
  );
  assert.equal(
    await prisma.calendarEvent.count({ where: { ownerId: a.userId } }),
    0,
  );
});

test('expired sessions are rejected and repeated login failures are rate limited with a consistent error envelope', async () => {
  const a = await client();
  await prisma.session.updateMany({
    where: { userId: a.userId },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  assert.equal(
    (await request('/auth/session', 'GET', undefined, a)).status,
    401,
  );
  let limited: Response | undefined;
  for (let i = 0; i < 11; i++) {
    const response = await request('/auth/login', 'POST', {
      email: a.email,
      password: 'incorrect-password-value',
    });
    if (response.status === 429) {
      limited = response;
      break;
    }
    assert.equal(response.status, 401);
  }
  assert.ok(limited);
  assert.ok(limited.headers.get('retry-after'));
  const error = (await limited.json()) as {
    error: { code: string };
    requestId: string;
  };
  assert.equal(error.error.code, 'RATE_LIMITED');
  assert.equal(typeof error.requestId, 'string');
});
