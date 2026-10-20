import { readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { parseCatalog } from './catalog.rules';
import { mergeCatalog } from './catalog-merge';
import { readStoredCatalog, writeStoredCatalog } from './catalog-store';

async function main() {
  const [input, reportPath, action] = process.argv.slice(2);
  if (!input || !reportPath || action !== '--apply')
    throw new Error(
      'Usage: catalog:store -- <reviewed-catalog.json> <NEW-report.json> --apply',
    );
  const incoming = parseCatalog(JSON.parse(readFileSync(input, 'utf8')));
  closeSync(openSync(reportPath, 'wx'));
  const db = new PrismaClient();
  try {
    const result = await db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(67204100)`;
        const base = (await readStoredCatalog(tx)) ?? {
          version: 1 as const,
          programs: [],
          courses: [],
        };
        const merged = mergeCatalog(base, incoming);
        await writeStoredCatalog(tx, merged.dataset);
        return {
          courses: merged.dataset.courses.length,
          conflicts: merged.conflicts,
        };
      },
      { timeout: 60000 },
    );
    writeFileSync(reportPath, JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
  } finally {
    await db.$disconnect();
  }
}
if (require.main === module)
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : 'Import failed');
    process.exitCode = 1;
  });
