import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { todayIn } from '../src/common/dates';
let app: INestApplication, base: string;
interface Client {
  cookie: string;
  csrf: string;
  id: string;
}
const users: Client[] = [];
before(async () => {
  process.env.NODE_ENV = 'test';
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  for (let i = 0; i < 2; i++) {
    const response = await fetch(base + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `profile-${randomBytes(8).toString('hex')}@example.com`,
        password: randomBytes(24).toString('hex'),
        displayName: 'Academic profile test',
      }),
    });
    assert.equal(response.status, 201);
    const value = (await response.json()) as {
      user: { id: string };
      csrfToken: string;
    };
    users.push({
      cookie: response.headers.get('set-cookie')!.split(';')[0]!,
      csrf: value.csrfToken,
      id: value.user.id,
    });
  }
});
after(async () => {
  if (app) {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
    await app.close();
  }
});
function request(client: Client, path: string, method = 'GET', body?: unknown) {
  return fetch(base + path, {
    method,
    headers: {
      Cookie: client.cookie,
      'X-CSRF-Token': client.csrf,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
const profile = (revision: string, change: Record<string, unknown> = {}) => ({
  universityId: 'uit',
  majorId: 'information-systems',
  admissionYear: 2024,
  trainingModeId: 'regular',
  specializationId: 'is-management',
  programId: '',
  currentSemesterId: '',
  revision,
  ...change,
});
test('academic selectors validate dependencies on the server and curriculum reads do not create personal records', async () => {
  const client = users[0]!;
  assert.equal((await fetch(base + '/academic/options')).status, 401);
  const options = await (await request(client, '/academic/options')).json();
  assert.equal(options.university.id, 'uit');
  assert.equal(options.trainingModes.length, 1);
  assert.equal(options.majors.length, 12);
  assert.equal(
    Math.max(...options.admissionYears),
    Number(todayIn('Asia/Ho_Chi_Minh').slice(0, 4)),
  );
  assert.equal(JSON.stringify(options).includes('sourceReference'), false);
  const current = await (await request(client, '/academic/profile')).json();
  for (const change of [
    { universityId: 'other' },
    { majorId: 'invented' },
    { trainingModeId: 'distance' },
    { admissionYear: Number(options.today.slice(0, 4)) + 1 },
    { majorId: 'computer-science' },
    { admissionYear: 2025 },
    { programId: 'uit-is-2024-healthcare' },
    {
      admissionYear: 2025,
      specializationId: '',
      currentSemesterId: 'year-3-term-1',
    },
  ])
    assert.equal(
      (
        await request(
          client,
          '/academic/profile',
          'PUT',
          profile(current.revision, change),
        )
      ).status,
      422,
    );
  assert.equal(
    (
      await request(
        client,
        '/academic/profile',
        'PUT',
        profile(current.revision),
      )
    ).status,
    200,
  );
  const curriculum = await (
    await request(client, '/academic/curriculum')
  ).json();
  assert.equal(curriculum.program.id, 'uit-is-2024-management');
  assert.ok(
    curriculum.courses.some((c: { code: string }) => c.code === 'IS336'),
  );
  assert.ok(
    !curriculum.courses.some((c: { code: string }) => c.code === 'IS344'),
  );
  for (const path of ['/academic/records', '/registration-plans', '/goals']) {
    const response = await request(client, path);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
  }
  const rowCount = await app
    .get(PrismaService)
    .calendarEvent.count({ where: { ownerId: client.id } });
  assert.equal(rowCount, 0);
  assert.equal(
    (await (await request(users[1]!, '/academic/curriculum')).json()).state,
    'missing-profile',
  );
});
test('profile changes require deliberate confirmation with recorded results, preserve actual attempts and detect stale revisions', async () => {
  const client = users[0]!;
  const record = await request(client, '/academic/records', 'POST', {
    courseCode: 'IS207',
    courseName: 'Original personal course label',
    credits: 3.5,
    grade: 8.5,
    semester: 'Historic personal semester',
  });
  assert.equal(record.status, 201);
  const records = await (await request(client, '/academic/records')).json();
  const before = await (await request(client, '/academic/profile')).json();
  const change = profile(before.revision, {
    specializationId: 'is-healthcare',
  });
  assert.equal(
    (await request(client, '/academic/profile', 'PUT', change)).status,
    409,
  );
  assert.equal(
    (
      await request(client, '/academic/profile', 'PUT', {
        ...change,
        confirmCurriculumChange: true,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(client, '/academic/profile', 'PUT', {
        ...change,
        confirmCurriculumChange: true,
      })
    ).status,
    409,
  );
  const curriculum = await (
    await request(client, '/academic/curriculum')
  ).json();
  assert.equal(curriculum.program.id, 'uit-is-2024-healthcare');
  assert.ok(
    curriculum.courses.some((c: { code: string }) => c.code === 'IS344'),
  );
  assert.ok(
    !curriculum.courses.some((c: { code: string }) => c.code === 'IS336'),
  );
  assert.deepEqual(
    await (await request(client, '/academic/records')).json(),
    records,
  );
  const fresh = await (await request(client, '/academic/profile')).json();
  const unsupported = profile(fresh.revision, {
    admissionYear: 2025,
    specializationId: '',
    programId: '',
    confirmCurriculumChange: true,
  });
  assert.equal(
    (await request(client, '/academic/profile', 'PUT', unsupported)).status,
    200,
  );
  assert.equal(
    (await (await request(client, '/academic/curriculum')).json()).state,
    'unavailable',
  );
  assert.deepEqual(
    await (await request(client, '/academic/records')).json(),
    records,
  );
});
test('legacy profiles are never rewritten on read, can retain their older year and preserve original values when reconciled', async () => {
  const client = users[1]!,
    prisma = app.get(PrismaService);
  const legacy = {
    university: 'UIT',
    major: 'Hệ thống thông tin',
    admissionYear: 2019,
    curriculumVersion: 'Chính quy',
    currentSemester: 'Original old semester',
  };
  await prisma.user.update({
    where: { id: client.id },
    data: { academicProfile: legacy },
  });
  const old = await (await request(client, '/academic/profile')).json();
  assert.deepEqual(old.profile, legacy);
  assert.equal(old.needsReconciliation, true);
  assert.equal(old.selection.admissionYear, 2019);
  await request(client, '/academic/curriculum');
  assert.deepEqual(
    (await prisma.user.findUniqueOrThrow({ where: { id: client.id } }))
      .academicProfile,
    legacy,
  );
  const result = await request(
    client,
    '/academic/profile',
    'PUT',
    profile(old.revision, { admissionYear: 2019, specializationId: '' }),
  );
  assert.equal(result.status, 200);
  const saved = await result.json();
  assert.deepEqual(saved.profile.legacyProfile, legacy);
  assert.equal(saved.profile.curriculumVersion, '');
  const again = await request(
    client,
    '/academic/profile',
    'PUT',
    profile(saved.revision, { admissionYear: 2019, specializationId: '' }),
  );
  assert.equal(again.status, 200);
  const own = await (await request(users[0]!, '/academic/profile')).json();
  assert.equal(
    (
      await request(
        users[0]!,
        '/academic/profile',
        'PUT',
        profile(own.revision, {
          admissionYear: 2019,
          specializationId: '',
          confirmCurriculumChange: true,
        }),
      )
    ).status,
    422,
  );
});
