import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
if (existsSync('.env') || existsSync('backend/.env')) {
  console.log(
    'Existing environment preserved. Configure missing values from .env.example manually.',
  );
} else {
  const password = randomBytes(24).toString('hex');
  writeFileSync('.env', `POSTGRES_PASSWORD=${password}\n`);
  writeFileSync(
    'backend/.env',
    `DATABASE_URL=postgresql://myuit:${password}@localhost:5432/myuit_nest\nPORT=3001\nWEB_ORIGIN=http://localhost:3000\nNODE_ENV=development\n`,
  );
  console.log(
    'Created ignored local development environment files with a random password.',
  );
}
