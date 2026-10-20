import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const backendDirectory = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === 'dev') {
  await import('./dev.mjs');
} else if (args.length) {
  console.error(
    'Usage: npm start (built API) or npm start dev (development watcher).',
  );
  process.exitCode = 1;
} else if (!existsSync(new URL('../dist/src/main.js', import.meta.url))) {
  console.error('API build missing. Run npm run build, or use npm start dev.');
  process.exitCode = 1;
} else {
  const server = spawn(
    process.execPath,
    ['--env-file-if-exists=.env', 'dist/src/main.js'],
    { cwd: backendDirectory, stdio: 'inherit' },
  );
  const stop = () => {
    if (server.exitCode === null && server.signalCode === null) server.kill();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  server.once('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  server.once('exit', (code, signal) => {
    process.exitCode = signal ? 0 : (code ?? 1);
  });
}
