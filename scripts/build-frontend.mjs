import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { synchronizeWorkerArtifact } from './pwa-artifact.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const frontend = join(root, 'frontend');
const nextCli = createRequire(join(frontend, 'package.json')).resolve(
  'next/dist/bin/next',
);
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
}
const gis = spawnSync(
  process.execPath,
  [join(root, 'scripts/build-campus-gis.mjs')],
  { cwd: root, stdio: 'inherit', env: process.env },
);
if (gis.status !== 0) process.exit(gis.status ?? 1);
const hash = createHash('sha256');
for (const path of [
  ...files(join(frontend, 'src')),
  ...files(join(frontend, 'public')).filter((p) => !p.endsWith('sw.js')),
  join(root, 'package-lock.json'),
  join(frontend, 'next.config.ts'),
  join(root, 'scripts/service-worker.js'),
  join(root, 'scripts/build-frontend.mjs'),
  join(root, 'scripts/pwa-artifact.mjs'),
].sort()) {
  hash.update(relative(root, path));
  hash.update(readFileSync(path));
}
// Turbopack can emit different chunk IDs for identical source built at a
// different absolute path. Each build must have a distinct cache/header ID.
const version = `${hash.digest('hex').slice(0, 20)}-${randomUUID().slice(0, 8)}`;
const routes = [
  '/',
  '/dashboard',
  '/campus-map',
  '/campus-services',
  '/calendar',
  '/registration-plans',
  '/academic',
  '/goals',
  '/courses',
  '/study',
  '/study-resources',
  '/settings',
  '/manifest.webmanifest',
  '/branding/uit-logo.svg',
  '/icons/myuit-192.png',
  '/icons/myuit-512.png',
];
const template = readFileSync(join(root, 'scripts/service-worker.js'), 'utf8');
// Ensure the worker exists when Next/platform adapters enumerate public files.
// The completed precache is written before this build command returns.
const writeWorker = (assets) =>
  writeFileSync(
    join(frontend, 'public/sw.js'),
    template
      .replace('__MYUIT_VERSION__', version)
      .replace(
        /\/\*__MYUIT_PRECACHE__\*\/\s*\[\]/,
        JSON.stringify([...routes, ...assets]),
      ),
  );
writeWorker([]);
const result = spawnSync(
  process.execPath,
  [nextCli, 'build'],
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
writeWorker(staticFiles);
const workerArtifacts = synchronizeWorkerArtifact(frontend);
const worker = readFileSync(join(frontend, 'public/sw.js'), 'utf8');
if (
  !worker.includes(version) ||
  worker.includes('__MYUIT_PRECACHE__') ||
  worker.includes('__MYUIT_VERSION__')
)
  throw new Error('Incomplete service worker build artifact');
writeFileSync(
  join(frontend, '.next/myuit-pwa.json'),
  JSON.stringify(
    {
      version,
      publicFile: 'public/sw.js',
      generatedBeforeNextBuild: true,
      finalizedAfterNextBuild: true,
      workerArtifacts,
      precacheResources: routes.length + staticFiles.length,
      workerSha256: createHash('sha256').update(worker).digest('hex'),
    },
    null,
    2,
  ),
);
console.log(
  `PWA ${version}: ${staticFiles.length} static assets and ${routes.length} app resources. Offline cache is prepared on first production visit.`,
);
