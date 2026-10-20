import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
const COST = 131072;
function derive(password: string, salt: string, N: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${COST}$8$1$${salt}$${(await derive(password, salt, COST)).toString('hex')}`;
}
export async function verifyPassword(password: string, stored: string | null) {
  const parts = stored?.split('$') ?? [];
  const legacy = parts.length === 3 && parts[0] === 'scrypt';
  const current =
    parts.length === 6 &&
    parts[0] === 'scrypt' &&
    parts[1] === String(COST) &&
    parts[2] === '8' &&
    parts[3] === '1';
  const salt =
    (legacy ? parts[1] : current ? parts[4] : undefined) ??
    '00000000000000000000000000000000';
  const expected =
    (legacy ? parts[2] : current ? parts[5] : undefined) ?? '0'.repeat(128);
  const actual = await derive(password, salt, legacy ? 16384 : COST);
  const target = /^[a-f0-9]{128}$/.test(expected)
    ? Buffer.from(expected, 'hex')
    : Buffer.alloc(64);
  return {
    valid: (legacy || current) && timingSafeEqual(actual, target),
    needsRehash: legacy,
  };
}
