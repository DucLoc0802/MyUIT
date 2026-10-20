import { readFileSync, writeFileSync, openSync, closeSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { parseCatalog } from './catalog.rules';
import { mergeSummaries } from './summary-import';
import { readStoredCatalog, writeStoredCatalog } from './catalog-store';

async function main() {
  const [input, output, action] = process.argv.slice(2);
  if (!input || !output || !['--prepare', '--apply'].includes(action ?? ''))
    throw new Error(
      'Usage: catalog:summaries -- <source.txt> <NEW-report.json> <--prepare|--apply>',
    );
  const text = readFileSync(resolve(input), 'utf8');
  const seed = parseCatalog(
    JSON.parse(
      readFileSync(
        resolve(__dirname, '../../../data/course-catalog.json'),
        'utf8',
      ),
    ),
  );
  // Reserve a NEW report before any database write.
  closeSync(openSync(resolve(output), 'wx'));
  const db = new PrismaClient();
  try {
    const result =
      action === '--apply'
        ? await db.$transaction(
            async (tx) => {
              await tx.$executeRaw`SELECT pg_advisory_xact_lock(67204100)`;
              const merged = mergeSummaries(
                (await readStoredCatalog(tx)) ?? seed,
                text,
                'Owner course summaries, 2026-10-20',
              );
              await writeStoredCatalog(tx, merged.dataset);
              return merged;
            },
            { timeout: 60000 },
          )
        : mergeSummaries(seed, text, 'Owner course summaries, 2026-10-20');
    writeFileSync(
      resolve(output),
      JSON.stringify(
        {
          mode: action,
          ...result.report,
          catalogCount: result.dataset.courses.length,
        },
        null,
        2,
      ) + '\n',
    );
    if (action === '--prepare')
      writeFileSync(
        resolve(output) + '.catalog.json',
        JSON.stringify(result.dataset, null, 2) + '\n',
        { flag: 'wx' },
      );
    console.log(
      JSON.stringify({
        mode: action,
        ...result.report,
        conflicts: result.report.conflicts.map(({ code, field }) => ({
          code,
          field,
        })),
        catalogCount: result.dataset.courses.length,
      }),
    );
  } finally {
    await db.$disconnect();
  }
}
if (require.main === module)
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Import failed');
    process.exitCode = 1;
  });
