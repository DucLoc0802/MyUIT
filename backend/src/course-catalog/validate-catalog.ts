import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCatalog } from './catalog.rules';
try {
  const data = parseCatalog(
    JSON.parse(
      readFileSync(
        resolve(process.argv[2] ?? 'data/course-catalog.json'),
        'utf8',
      ),
    ),
  );
  console.log(
    `Valid catalog: ${data.courses.length} courses, ${data.programs.length} programs`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Invalid catalog');
  process.exitCode = 1;
}
