import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const frontend = join(root, 'frontend');
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
}
const hash = createHash('sha256');
for (const path of [
  ...files(join(frontend, 'src')),
  ...files(join(frontend, 'public')).filter((p) => !p.endsWith('sw.js')),
  join(root, 'package-lock.json'),
  join(frontend, 'next.config.ts'),
  join(root, 'scripts/service-worker.js'),
  join(root, 'scripts/build-frontend.mjs'),
].sort()) {
  hash.update(relative(root, path));
  hash.update(readFileSync(path));
}
// Turbopack can emit different chunk IDs for identical source built at a
// different absolute path. Each build must have a distinct cache/header ID.
const version = `${hash.digest('hex').slice(0, 20)}-${randomUUID().slice(0, 8)}`;
const result = spawnSync(
  process.execPath,
  [join(root, 'node_modules/next/dist/bin/next'), 'build'],
  {
    cwd: frontend,
    stdio: 'inherit',
    env: { ...process.env, MYUIT_BUILD_VERSION: version },
  },
);
if (result.status !== 0) process.exit(result.status ?? 1);
// Hosting providers can deny source maps (403). They are debugging artifacts,
// never runtime dependencies; including them makes the whole SW install fail.
const staticFiles = files(join(frontend, '.next/static'))
  .filter((p) => !p.endsWith('.map'))
  .map(
    (p) =>
      '/_next/static/' +
      relative(join(frontend, '.next/static'), p).replaceAll('\\', '/'),
  );
const routes = [
  '/',
  '/calendar',
  '/registration-plans',
  '/academic',
  '/goals',
  '/courses',
  '/study-resources',
  '/settings',
  '/manifest.webmanifest',
  '/branding/uit-logo.svg',
  '/icons/myuit-192.png',
  '/icons/myuit-512.png',
];
const template = readFileSync(join(root, 'scripts/service-worker.js'), 'utf8');
writeFileSync(
  join(frontend, 'public/sw.js'),
  template
    .replace('__MYUIT_VERSION__', version)
    .replace(
      /\/\*__MYUIT_PRECACHE__\*\/\s*\[\]/,
      JSON.stringify([...routes, ...staticFiles]),
    ),
);
console.log(
  `PWA ${version}: ${staticFiles.length} static assets and ${routes.length} app resources. Offline cache is prepared on first production visit.`,
);
