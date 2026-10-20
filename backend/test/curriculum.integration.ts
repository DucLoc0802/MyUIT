import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  importCurricula,
  loadCurriculumFiles,
  readCurrentCurricula,
} from '../src/curricula/curriculum.store';

let app: INestApplication, base: string, db: PrismaService;
interface Client {
  id: string;
  cookie: string;
  csrf: string;
  password: string;
}
const users: Client[] = [];
before(async () => {
  process.env.NODE_ENV = 'test';
  ({ app } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()) + '/api/v1';
  db = app.get(PrismaService);
  for (let i = 0; i < 2; i++) {
    const password = randomBytes(24).toString('hex');
    const r = await fetch(base + '/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'curriculum-' + randomBytes(8).toString('hex') + '@example.com',
        displayName: 'Kiểm thử chương trình',
        password,
      }),
    });
    assert.equal(r.status, 201);
    const v = (await r.json()) as { user: { id: string }; csrfToken: string };
    users.push({
      id: v.user.id,
      cookie: r.headers.get('set-cookie')!.split(';')[0]!,
      csrf: v.csrfToken,
      password,
    });
  }
});
after(async () => {
  if (app) {
    await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
    await app.close();
  }
});
const request = (
  client: Client,
  path: string,
  method = 'GET',
  body?: unknown,
) =>
  fetch(base + path, {
    method,
    headers: {
      Cookie: client.cookie,
      'X-CSRF-Token': client.csrf,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

test('PostgreSQL fresh import/repeat/source update is atomic and preserves global/personal data; failure rolls back', async () => {
  const documents = loadCurriculumFiles(),
    count = await db.curriculumVersion.count(),
    personal = await db.personalWorkspace.findMany(),
    courses = await db.sharedCourse.findMany({ orderBy: { code: 'asc' } });
  const d = structuredClone(documents[0]!);
  d.curriculum_id = 'synthetic-' + randomBytes(6).toString('hex');
  d.program.name = 'Synthetic transaction-only curriculum';
  d.knowledge_groups = [d.knowledge_groups[0]!];
  d.knowledge_groups[0]!.parent_group_id = null;
  d.requirements = [];
  d.specializations = [];
  d.alternative_slots = [];
  d.issues = [];
  d.graduation_pathways = {
    mode: 'choose_one_pathway',
    pathways: [],
    mandatory_companions: [],
  };
  const m = d.course_memberships[0]!;
  d.course_memberships = [
    {
      ...m,
      course_code: 'ZZ' + String(Math.floor(Math.random() * 9000) + 1000),
      group_ids: [d.knowledge_groups[0]!.group_id],
      primary_group_id: d.knowledge_groups[0]!.group_id,
      occurrences: [
        { ...m.occurrences[0]!, group_id: d.knowledge_groups[0]!.group_id },
      ],
    },
  ];
  const code = d.course_memberships[0]!.course_code;
  assert.equal(await db.sharedCourse.count({ where: { code } }), 0);
  const rollback = new Error('Intentional synthetic rollback');
  await assert.rejects(
    db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(67204101)`;
        const fresh = await importCurricula(tx, [d]);
        assert.equal(fresh.insertedVersions, 1);
        assert.equal(fresh.newCourses, 1);
        await tx.sharedCourse.update({
          where: { code },
          data: {
            description: 'Preserved synthetic summary',
            credits: 9,
            creditsSource: 'Synthetic test-only credit source',
          },
        });
        assert.equal((await importCurricula(tx, [d])).unchangedVersions, 1);
        d.program.name = 'Changed source revision';
        assert.equal((await importCurricula(tx, [d])).insertedVersions, 1);
        assert.equal(
          await tx.curriculumVersion.count({
            where: { curriculumId: d.curriculum_id },
          }),
          2,
        );
        assert.equal(
          (await tx.sharedCourse.findUniqueOrThrow({ where: { code } }))
            .description,
          'Preserved synthetic summary',
        );
        assert.equal(
          Number(
            (await tx.sharedCourse.findUniqueOrThrow({ where: { code } }))
              .credits,
          ),
          9,
        );
        assert.equal(
          (await readCurrentCurricula(tx)).find(
            (v) => v.document.curriculum_id === d.curriculum_id,
          )!.document.program.name,
          'Changed source revision',
        );
        throw rollback;
      },
      { timeout: 120000 },
    ),
    (e) => e === rollback,
  );
  assert.equal(
    await db.curriculum.count({ where: { id: d.curriculum_id } }),
    0,
  );
  assert.equal(await db.sharedCourse.count({ where: { code } }), 0);
  assert.equal(await db.curriculumVersion.count(), count);
  assert.deepEqual(
    await db.sharedCourse.findMany({ orderBy: { code: 'asc' } }),
    courses,
  );
  assert.deepEqual(await db.personalWorkspace.findMany(), personal);
});

test('authenticated curriculum APIs isolate selections, preserve plans/grades and reject invalid or stale allocation writes', async () => {
  const user = users[0]!,
    other = users[1]!;
  assert.equal((await fetch(base + '/curricula')).status, 401);
  assert.equal(
    (
      await request(
        user,
        '/curricula/he-thong-thong-tin?versionId=a&versionId=b',
      )
    ).status,
    422,
  );
  assert.equal(
    (
      await request(
        user,
        '/curricula/he-thong-thong-tin?specializationId=unsupported',
      )
    ).status,
    422,
  );
  const options = (await (await request(user, '/curricula')).json()) as {
    id: string;
    versionId: string;
  }[];
  assert.equal(options.length, 12);
  const ht = options.find((o) => o.id === 'he-thong-thong-tin')!,
    mm = options.find((o) => o.id === 'truyen-thong-da-phuong-tien')!,
    se = options.find((o) => o.id === 'ky-thuat-phan-mem')!;
  const workspace = await (await request(user, '/users/me/workspace')).json();
  const plan = {
    ...workspace.plan,
    attempts: [
      {
        id: 'preserved-grade',
        courseCode: 'IS201',
        courseName: 'Môn đã nhập',
        semester: 1,
        credits: 4,
        lectureCredits: 3,
        practiceCredits: 1,
        actual: 8,
        expected: 9,
        kind: 'numeric',
        result: 'unknown',
        attemptType: 'initial',
        catalogCode: 'IS201',
        programId: null,
      },
    ],
  };
  assert.equal(
    (
      await request(user, '/users/me/workspace/plan', 'PUT', {
        revision: workspace.revision,
        plan,
      })
    ).status,
    200,
  );
  const payload = {
    revision: 0,
    versionId: ht.versionId,
    specializationId: 'is-management',
    pathwayId: 'project_and_seminar',
    seminarCourseCodes: ['IS402'],
    allocations: [],
    confirmChange: false,
  };
  const r = await request(
    user,
    '/academic/curriculum-selection',
    'PUT',
    payload,
  );
  assert.equal(r.status, 200);
  const selection = await r.json();
  assert.equal(selection.assessment.seminarCreditState, 'insufficient');
  assert.equal(
    (await (await request(other, '/academic/curriculum-selection')).json())
      .selection,
    null,
  );
  assert.equal(
    (await request(user, '/academic/curriculum-selection', 'PUT', payload))
      .status,
    409,
  );
  assert.equal(
    (
      await request(user, '/academic/curriculum-selection', 'PUT', {
        ...payload,
        revision: 1,
        specializationId: 'is-healthcare',
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request(user, '/academic/curriculum-selection', 'PUT', {
        ...payload,
        revision: 1,
        specializationId: 'is-healthcare',
        seminarCourseCodes: ['IS355'],
        confirmChange: true,
      })
    ).status,
    200,
  );
  assert.deepEqual(
    (await (await request(user, '/users/me/workspace')).json()).plan,
    plan,
  );
  const invalid = {
    ...payload,
    revision: 2,
    versionId: mm.versionId,
    specializationId: '',
    pathwayId: 'project_and_seminar',
    seminarCourseCodes: ['MM205'],
    allocations: [{ courseCode: 'MM205', groupId: 'direction_ai' }],
    confirmChange: true,
  };
  assert.equal(
    (await request(user, '/academic/curriculum-selection', 'PUT', invalid))
      .status,
    422,
  );
  assert.equal(
    (
      await request(user, '/academic/curriculum-selection', 'PUT', {
        ...invalid,
        allocations: [],
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(user, '/academic/curriculum-selection', 'PUT', {
        ...invalid,
        revision: 3,
        versionId: se.versionId,
        seminarCourseCodes: ['SE409'],
        allocations: [],
      })
    ).status,
    422,
  );
  const detail = await (
    await request(
      user,
      '/curricula/he-thong-thong-tin?specializationId=is-management',
    )
  ).json();
  assert.equal(detail.specializations.length, 2);
  assert.ok(!detail.courses.some((c: { code: string }) => c.code === 'IS344'));
  const catalog = await (await request(user, '/courses?q=SE409')).json();
  assert.equal(catalog.items[0].code, 'SE409');
  assert.equal(catalog.items[0].description, null);
  const tech = await (await request(user, '/courses/IS216')).json();
  assert.ok(tech.technologies.some((t: { name: string }) => t.name === 'Java'));
  assert.deepEqual(
    (await (await request(user, '/users/me/workspace')).json()).plan,
    plan,
  );
  for (const client of [user, other]) {
    const previous = await (
      await request(client, '/academic/curriculum-selection')
    ).json();
    assert.equal(
      (
        await request(client, '/users/me/personal-data', 'DELETE', {
          password: client.password,
          confirmation: 'XÓA DỮ LIỆU',
        })
      ).status,
      204,
    );
    const cleared = await (
      await request(client, '/academic/curriculum-selection')
    ).json();
    assert.equal(cleared.selection, null);
    assert.equal(cleared.revision, previous.revision + 1);
    assert.equal(
      (
        await request(client, '/academic/curriculum-selection', 'PUT', {
          ...payload,
          revision: previous.revision,
        })
      ).status,
      409,
    );
  }
});
