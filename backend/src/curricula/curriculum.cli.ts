import { writeFileSync, openSync, closeSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import {
  importCurricula,
  loadCurriculumFiles,
  readCurrentCurricula,
} from './curriculum.store';
async function main() {
  const action = process.argv[2] ?? '--dry-run';
  if (!['--dry-run', '--apply'].includes(action))
    throw Error('Use --dry-run or --apply [new-report.json]');
  const documents = loadCurriculumFiles(),
    db = new PrismaClient();
  if (process.argv[3]) closeSync(openSync(process.argv[3], 'wx'));
  try {
    const existing = await db.sharedCourse.findMany({ select: { code: true } }),
      codes = new Set(existing.map((c) => c.code));
    const missing = [
      ...new Set(
        documents.flatMap((d) =>
          d.course_memberships.map((m) => m.course_code),
        ),
      ),
    ].filter((c) => !codes.has(c));
    const before = await readCurrentCurricula(db);
    const result =
      action === '--apply'
        ? await db.$transaction(
            async (tx) => {
              await tx.$executeRaw`SELECT pg_advisory_xact_lock(67204101)`;
              return importCurricula(tx, documents);
            },
            { timeout: 120000 },
          )
        : {
            validatedCurricula: documents.length,
            existingVersions: before.length,
            newCourseCodes: missing,
          };
    const report = { action, ...result };
    if (process.argv[3])
      writeFileSync(process.argv[3], JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report));
  } finally {
    await db.$disconnect();
  }
}
if (require.main === module)
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : 'Curriculum import failed');
    process.exitCode = 1;
  });
