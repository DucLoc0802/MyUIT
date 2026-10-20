export function runtimeConfig(env: NodeJS.ProcessEnv = process.env) {
  const production = env.NODE_ENV === 'production';
  const webOrigin = env.WEB_ORIGIN ?? 'http://localhost:3000';
  let origin: URL;
  try {
    origin = new URL(webOrigin);
  } catch {
    throw new Error('WEB_ORIGIN must be an HTTP(S) origin');
  }
  if (
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.pathname !== '/' ||
    origin.origin !== webOrigin ||
    (production && origin.protocol !== 'https:')
  )
    throw new Error(
      'WEB_ORIGIN must be an exact HTTP(S) origin; production requires HTTPS',
    );
  if (production && !env.DATABASE_URL)
    throw new Error('Production requires DATABASE_URL');
  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be an integer between 1 and 65535');
  const host = env.HOST ?? '127.0.0.1';
  if (!['127.0.0.1', '0.0.0.0', '::1', '::'].includes(host))
    throw new Error('HOST must be an explicit IPv4/IPv6 bind address');
  return { webOrigin, port, host };
}
