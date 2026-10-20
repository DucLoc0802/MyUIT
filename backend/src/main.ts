import { createApp } from './bootstrap';
import { runtimeConfig } from './config';
async function main() {
  const { port, host } = runtimeConfig();
  const { app } = await createApp();
  await app.listen(port, host);
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Startup failed');
  process.exitCode = 1;
});
