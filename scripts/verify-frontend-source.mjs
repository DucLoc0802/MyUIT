// Creates a fresh source snapshot; never moves or deletes the real backend.
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve(import.meta.dirname, '..');
const destination = join(
  root,
  '.tools',
  'stabilization',
  `clean-source-${Date.now()}`,
);
await mkdir(destination, { recursive: true });
for (const file of ['package.json', 'package-lock.json', '.npmrc']) {
  try {
    await cp(join(root, file), join(destination, file));
  } catch (error) {
    if (file !== '.npmrc' || error.code !== 'ENOENT') throw error;
  }
}
await cp(join(root, 'frontend'), join(destination, 'frontend'), {
  recursive: true,
  filter: (path) =>
    !path
      .split(/[/\\]/)
      .some((part) =>
        [
          'node_modules',
          '.next',
          '.env',
          '.env.local',
          'test-results',
          'playwright-report',
        ].includes(part),
      ) &&
    !path.split(/[/\\]/).some((part) => part.startsWith('.env')) &&
    !path.endsWith('.tsbuildinfo') &&
    !['next-env.d.ts', 'sw.js'].includes(path.split(/[/\\]/).at(-1)) &&
    !path.replaceAll('\\', '/').includes('/public/gis'),
});
await cp(join(root, 'assets/campus'), join(destination, 'assets/campus'), {
  recursive: true,
});
await cp(join(root, 'shared'), join(destination, 'shared'), {
  recursive: true,
});
await cp(join(root, 'integrations'), join(destination, 'integrations'), {
  recursive: true,
  filter: (path) =>
    !path
      .split(/[/\\]/)
      .some(
        (part) =>
          ['node_modules', 'dist'].includes(part) || part.startsWith('.env'),
      ) && !path.endsWith('.tsbuildinfo'),
});
await cp(
  join(root, 'contracts', 'fixtures'),
  join(destination, 'contracts', 'fixtures'),
  { recursive: true },
);
await mkdir(join(destination, 'scripts'), { recursive: true });
for (const script of [
  'verify-frontend-source.mjs',
  'build-frontend.mjs',
  'build-campus-gis.mjs',
  'campus-dataset.mjs',
  'campus-dataset.test.mjs',
  'pwa-artifact.mjs',
  'pwa-artifact.test.mjs',
  'service-worker.js',
]) {
  await cp(join(root, 'scripts', script), join(destination, 'scripts', script));
}
const forbidden = [];
async function scan(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const file = join(path, entry.name);
    if (entry.isDirectory()) await scan(file);
    else if (/\.(?:[cm]?[jt]sx?|json)$/.test(entry.name)) {
      const contents = await readFile(file, 'utf8');
      if (
        /(?:from\s*|import\s*\(|require\s*\()\s*['"][^'"]*backend[/\\]|\.\.\/backend\/\.env|@nestjs\/|@prisma\/client/.test(
          contents,
        )
      )
        forbidden.push(file);
    }
  }
}
await scan(join(destination, 'frontend'));
if (forbidden.length)
  throw new Error(`Legacy source dependencies remain: ${forbidden.join(', ')}`);
const commands = [
  [
    'ci',
    '--no-audit',
    '--no-fund',
    '--cache',
    join(root, '.tools', 'npm-cache'),
  ],
  ['run', 'lint'],
  ['run', 'typecheck'],
  ['test'],
  ['run', 'build'],
];
const npmCli = process.env.npm_execpath;
if (!npmCli)
  throw new Error('Run this verification with npm run verify:frontend-source.');
const results = [];
// The candidate source snapshot includes local untracked work deliberately.
// Passing this build must never be confused with a tracked-only Git checkout.
const git = (args) =>
  spawnSync(
    'git',
    [
      '--no-optional-locks',
      '-c',
      `safe.directory=${root.replaceAll('\\', '/')}`,
      ...args,
    ],
    { cwd: root, encoding: 'utf8' },
  );
const trackedResult = git(['ls-files', '-z']);
const untrackedResult = git([
  'ls-files',
  '--others',
  '--exclude-standard',
  '-z',
]);
if (trackedResult.status !== 0 || untrackedResult.status !== 0)
  throw new Error('Cannot verify Git source representation');
const tracked = new Set(trackedResult.stdout.split('\0'));
const untracked = new Set(untrackedResult.stdout.split('\0'));
const candidateFiles = [];
async function inventory(directory, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (entry.isDirectory())
      await inventory(join(directory, entry.name), name + '/');
    else candidateFiles.push(name);
  }
}
await inventory(destination);
const requiredUntracked = candidateFiles.filter(
  (file) => !tracked.has(file) && untracked.has(file),
);
const ignoredSource = candidateFiles.filter(
  (file) => !tracked.has(file) && !untracked.has(file),
);
if (ignoredSource.length)
  throw new Error(
    `Candidate source is ignored by Git: ${ignoredSource.join(', ')}`,
  );
await writeFile(
  join(destination, 'deployable-files.json'),
  JSON.stringify(
    {
      candidateFiles,
      requiredUntracked,
      gitCheckoutReady: requiredUntracked.length === 0,
    },
    null,
    2,
  ),
);
for (const args of commands) {
  const environment = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' };
  delete environment.CAMPUS_GIS_DATA_DIR;
  delete environment.CAMPUS_GIS_TILE_BASE_URL;
  delete environment.CAMPUS_GIS_SCHEDULE_URL;
  delete environment.NODE_ENV;
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    cwd: destination,
    encoding: 'utf8',
    env: environment,
    maxBuffer: 16 * 1024 * 1024,
  });
  const log = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  await writeFile(join(destination, `verify-${results.length}.log`), log);
  results.push({
    command: `npm ${args.join(' ')}`,
    exitCode: result.status,
    error: result.error?.message,
  });
  console.log(results.at(-1));
  if (result.status !== 0) {
    console.error(log.slice(-6000));
    break;
  }
}
await writeFile(
  join(destination, 'verification.json'),
  JSON.stringify(
    {
      destination,
      backendPresent: false,
      externalDatasetOverride: false,
      sourceScan: forbidden,
      candidateSourceBuildPassed:
        results.length === commands.length &&
        results.every((r) => r.exitCode === 0),
      gitCheckoutReady: requiredUntracked.length === 0,
      requiredUntracked,
      results,
    },
    null,
    2,
  ),
);
console.log(`Source evidence: ${destination}`);
console.log(
  `Git checkout readiness: ${requiredUntracked.length ? 'BLOCKED: required source is untracked' : 'tracked source represented'} (${requiredUntracked.length} required untracked files)`,
);
if (results.length !== commands.length || results.some((r) => r.exitCode !== 0))
  process.exitCode = 1;
