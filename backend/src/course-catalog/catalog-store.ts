import { Prisma, type PrismaClient } from '@prisma/client';
import { parseCatalog, type CatalogDataset } from './catalog.rules';

type CatalogStore = Pick<
  PrismaClient,
  'sharedCourse' | 'sharedCatalogProgram' | 'sharedCourseMembership'
>;
const json = (value: unknown) =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

export async function readStoredCatalog(
  db: CatalogStore,
): Promise<CatalogDataset | null> {
  const [courses, programs, memberships] = await Promise.all([
    db.sharedCourse.findMany(),
    db.sharedCatalogProgram.findMany(),
    db.sharedCourseMembership.findMany(),
  ]);
  if (!courses.length && !programs.length) return null;
  return parseCatalog({
    version: 1,
    programs: programs.map((p) => ({ id: p.id, ...(p.metadata as object) })),
    courses: courses.map((c) => ({
      code: c.code,
      name: c.name,
      description: c.description,
      credits: c.credits === null ? null : Number(c.credits),
      sourceReference: c.sourceReference,
      creditsSource: c.creditsSource,
      ...(c.descriptionSource
        ? { descriptionSource: c.descriptionSource }
        : {}),
      requirements: c.requirements,
      classifications: memberships
        .filter((m) => m.courseCode === c.code)
        .map((m) => ({ programId: m.programId, ...(m.metadata as object) })),
    })),
  });
}

// Operator transaction only: no deletes and no personal-table access.
export async function writeStoredCatalog(
  db: CatalogStore,
  input: CatalogDataset,
) {
  const data = parseCatalog(input);
  for (const { id, ...metadata } of data.programs)
    await db.sharedCatalogProgram.upsert({
      where: { id },
      create: { id, metadata: json(metadata) },
      update: { metadata: json(metadata) },
    });
  for (const { classifications, ...course } of data.courses) {
    const values = {
      ...course,
      descriptionSource: course.descriptionSource ?? null,
      requirements: json(course.requirements),
    };
    await db.sharedCourse.upsert({
      where: { code: course.code },
      create: values,
      update: values,
    });
    for (const { programId, ...metadata } of classifications)
      await db.sharedCourseMembership.upsert({
        where: { courseCode_programId: { courseCode: course.code, programId } },
        create: {
          courseCode: course.code,
          programId,
          metadata: json(metadata),
        },
        update: { metadata: json(metadata) },
      });
  }
}
