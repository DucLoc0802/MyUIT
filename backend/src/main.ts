import { createApp } from './bootstrap';
async function main() {
  const { app } = await createApp();
  await app.listen(Number(process.env.PORT ?? 3001), '127.0.0.1');
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Startup failed');
  process.exitCode = 1;
});
