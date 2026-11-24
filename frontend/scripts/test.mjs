import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const discover = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? discover(join(directory, entry.name))
      : entry.name.endsWith('.test.ts')
        ? [join(directory, entry.name)]
        : [],
  );
const files = discover(root).sort();
if (!files.length) throw new Error('No frontend unit tests discovered');
const result = spawnSync(
  process.execPath,
  ['--experimental-strip-types', '--test', ...files],
  {
    stdio: 'inherit',
    env: process.env,
  },
);
process.exitCode = result.status ?? 1;
