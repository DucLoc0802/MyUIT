import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './bootstrap';
async function main() {
  const { app, document } = await createApp();
  writeFileSync(
    resolve('../contracts/openapi.json'),
    JSON.stringify(document, null, 2) + '\n',
  );
  await app.close();
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
