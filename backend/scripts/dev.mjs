import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const backendDirectory = fileURLToPath(new URL('../', import.meta.url));
let server;
let stopping = false;
let restartQueue = Promise.resolve();

function stopChild(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }
    child.once('exit', resolve);
    child.kill();
  });
}
function compiled() {
  restartQueue = restartQueue
    .then(async () => {
      await stopChild(server);
      if (stopping) return;
      console.log('[dev] Compilation succeeded; starting API.');
      server = spawn(
        process.execPath,
        ['--env-file-if-exists=.env', 'dist/src/main.js'],
        { cwd: backendDirectory, stdio: 'inherit' },
      );
      server.once('error', (error) => console.error(`[dev] ${error.message}`));
      server.once('exit', (code) => {
        if (!stopping && code)
          console.error(
            '[dev] API stopped. Fix the error and save a source file to restart.',
          );
      });
    })
    .catch((error) => {
      console.error(error.message);
      shutdown(1);
    });
}
const compiler = spawn(
  process.execPath,
  [
    require.resolve('typescript/bin/tsc'),
    '--watch',
    '--pretty',
    'false',
    '--preserveWatchOutput',
  ],
  { cwd: backendDirectory, stdio: ['inherit', 'pipe', 'inherit'] },
);
let output = '';
compiler.stdout.on('data', (chunk) => {
  process.stdout.write(chunk);
  output += chunk.toString();
  let newline;
  while ((newline = output.indexOf('\n')) >= 0) {
    const line = output.slice(0, newline);
    output = output.slice(newline + 1);
    if (
      line.includes('Found 0 errors.') &&
      line.includes('Watching for file changes.')
    )
      compiled();
  }
});
compiler.once('error', (error) => {
  console.error(error.message);
  shutdown(1);
});
compiler.once('exit', (code) => {
  if (!stopping) shutdown(code ?? 1);
});
async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  await Promise.all([stopChild(compiler), stopChild(server)]);
  await restartQueue;
  process.exitCode = code;
}
process.once('SIGINT', () => shutdown());
process.once('SIGTERM', () => shutdown());
