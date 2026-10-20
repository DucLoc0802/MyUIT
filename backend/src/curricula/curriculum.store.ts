import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Prisma, type PrismaClient } from '@prisma/client';
import { parseCurriculum, type NormalizedCurriculum } from './curriculum.rules';

export const jsonValue = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
const canonical = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, canonical(v)]),
        )
      : v;
export const curriculumHash = (d: NormalizedCurriculum) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(d)))
    .digest('hex');
export function loadCurriculumFiles(
  directory = resolve(__dirname, '../../../../data/current/curricula'),
) {
  const documents = readdirSync(directory)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) =>
      parseCurriculum(JSON.parse(readFileSync(resolve(directory, f), 'utf8'))),
    );
  if (
    documents.length !== 12 ||
    new Set(documents.map((d) => d.curriculum_id)).size !== 12
  )
    throw Error('Expected twelve unique curricula');
  return documents;
}
type Store = Pick<
  PrismaClient,
  'curriculum' | 'curriculumVersion' | 'curriculumCourse' | 'sharedCourse'
>;
export async function readCurrentCurricula(db: Store) {
  const active = await db.curriculum.findMany({ orderBy: { id: 'asc' } });
  const versions = await db.curriculumVersion.findMany({
    where: { id: { in: active.map((c) => c.currentVersionId) } },
  });
  if (versions.length !== active.length)
    throw Error('Incomplete current curriculum references');
  return versions.map((v) => ({
    versionId: v.id,
    document: parseCurriculum(v.document),
  }));
}
// The caller owns the transaction and advisory lock. Never accesses personal delegates.
export async function importCurricula(
  db: Store,
  input: NormalizedCurriculum[],
) {
  const documents = input.map(parseCurriculum);
  if (new Set(documents.map((d) => d.curriculum_id)).size !== documents.length)
    throw Error('Duplicate curriculum');
  let insertedVersions = 0,
    newCourses = 0,
    unchangedVersions = 0;
  const existing = new Set(
    (await db.sharedCourse.findMany({ select: { code: true } })).map(
      (c) => c.code,
    ),
  );
  for (const d of documents) {
    const digest = curriculumHash(d),
      versionId = d.curriculum_id + ':' + digest;
    await db.curriculum.upsert({
      where: { id: d.curriculum_id },
      create: {
        id: d.curriculum_id,
        name: d.program.name,
        currentVersionId: versionId,
      },
      update: { name: d.program.name, currentVersionId: versionId },
    });
    if (await db.curriculumVersion.findUnique({ where: { id: versionId } })) {
      unchangedVersions++;
      continue;
    }
    await db.curriculumVersion.create({
      data: {
        id: versionId,
        curriculumId: d.curriculum_id,
        sourceHash: digest,
        document: jsonValue(d),
      },
    });
    insertedVersions++;
    for (const m of d.course_memberships) {
      if (!existing.has(m.course_code)) {
        await db.sharedCourse.upsert({
          where: { code: m.course_code },
          create: {
            code: m.course_code,
            name: m.course_name,
            credits: null,
            description: null,
            sourceReference:
              'data/current/curricula/' + d.curriculum_id + '.json',
            creditsSource: null,
            descriptionSource: null,
            requirements: [],
          },
          update: {},
        });
        existing.add(m.course_code);
        newCourses++;
      }
      await db.curriculumCourse.create({
        data: { versionId, courseCode: m.course_code, metadata: jsonValue(m) },
      });
    }
  }
  return {
    insertedVersions,
    unchangedVersions,
    newCourses,
    curricula: documents.length,
    memberships: documents.reduce((n, d) => n + d.course_memberships.length, 0),
  };
}
