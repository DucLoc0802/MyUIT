// Language-independent HTTP acceptance runner. Does not inspect backend internals.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
const base = process.env.API_BASE_URL ?? 'http://127.0.0.1:3001/api/v1';
let cookie = '',
  csrf = '',
  goalId = '';
async function request(path, method = 'GET', body) {
  return fetch(base + path, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method !== 'GET' ? { 'X-CSRF-Token': csrf } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
try {
  const email = `contract-${randomBytes(6).toString('hex')}@example.com`;
  const result = await request('/auth/register', 'POST', {
    displayName: 'Contract fixture',
    email,
    password: randomBytes(24).toString('hex'),
  });
  assert.equal(result.status, 201);
  cookie = result.headers.get('set-cookie').split(';')[0];
  csrf = (await result.json()).csrfToken;
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const created = await request('/goals', 'POST', {
    title: 'Cross-backend acceptance',
    startDate: today,
    endDate: today,
  });
  assert.equal(created.status, 201);
  goalId = (await created.json()).id;
  assert.equal(
    (
      await request(`/goals/${goalId}/journal/${today}`, 'PATCH', {
        note: 'Preserve journal',
        rating: 8,
      })
    ).status,
    200,
  );
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await request(`/goals/${goalId}/checkins/${today}`, 'PUT')).status,
      200,
    );
  const removed = await request(`/goals/${goalId}/checkins/${today}`, 'DELETE');
  assert.deepEqual(await removed.json(), {
    date: today,
    checkedIn: false,
    note: 'Preserve journal',
    rating: 8,
  });
  assert.equal(
    (
      await request('/goals', 'POST', {
        title: 'Invalid',
        startDate: '2026-02-30',
        endDate: '2026-02-01',
      })
    ).status,
    422,
  );
  assert.equal((await request(`/goals/${goalId}`, 'DELETE')).status, 204);
  goalId = '';
  assert.equal((await request('/auth/logout', 'POST')).status, 204);
  assert.equal((await request('/goals')).status, 401);
  console.log(
    'Shared HTTP contract scenarios passed. The disposable fixture account remains; no application data was removed beyond its goal.',
  );
} finally {
  if (goalId) await request(`/goals/${goalId}`, 'DELETE');
}
