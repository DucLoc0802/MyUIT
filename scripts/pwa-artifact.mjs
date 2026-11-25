import { existsSync, readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

// The Next/Vercel adapter can copy public assets before the final chunk list
// exists. Its post-build sync only adds missing files, so replace that copy.
export function synchronizeWorkerArtifact(frontend) {
  const publicFile = join(frontend, 'public/sw.js');
  const paths = ['public/sw.js'];
  const configPath = join(frontend, '.next/output/config.json');
  if (existsSync(configPath)) {
    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    if (config.version !== 3)
      throw new Error(
        'Unsupported Next build output version for service worker',
      );
    const staticDirectory = join(frontend, '.next/output/static');
    mkdirSync(staticDirectory, { recursive: true });
    copyFileSync(publicFile, join(staticDirectory, 'sw.js'));
    paths.push('.next/output/static/sw.js');
  }
  return paths;
}
