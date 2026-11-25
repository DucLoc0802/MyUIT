import 'fake-indexeddb/auto';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalDatabase } from '../../local-db/database.ts';
import type { LocalEvent, LocalGoal } from '../../local-db/types.ts';

// The browser bundler accepts JSON imports without attributes. This test-only
// loader lets Node exercise that same facade without changing production code.
registerHooks({
  load(url, context, nextLoad) {
    return nextLoad(
      url,
      url.endsWith('.json')
        ? { ...context, importAttributes: { type: 'json' } }
        : context,
    );
  },
});
const { handleLocalApi } = await import('../local-api.ts');

// This process owns a fresh fake IndexedDB; no browser/student data is touched.
beforeEach(async () => {
  await LocalDatabase.clearAll();
});

test('local facade preserves origin rejection and unsupported-request errors', async () => {
  await assert.rejects(handleLocalApi('https://example.invalid/events'), {
    message: 'Chỉ hỗ trợ thao tác dữ liệu trên thiết bị.',
  });
  await assert.rejects(handleLocalApi('/missing?x=1'), {
    message: 'Thao tác chưa được hỗ trợ trên thiết bị: GET /missing?x=1',
  });
  await assert.rejects(handleLocalApi('/events/missing-record'), {
    message: 'Không tìm thấy sự kiện.',
  });
});

test('event facade retains clock times, date filtering, revisions and stored shape', async () => {
  const created = (await handleLocalApi('/events', 'POST', {
    title: 'Refactor fixture',
    date: '2026-11-02',
    start: '08:07',
    end: '09:13',
    location: 'B4.10',
    category: 'personal',
  })) as LocalEvent;
  const rows = (await handleLocalApi(
    '/events?from=2026-11-02&to=2026-11-02',
  )) as { items: LocalEvent[] };
  assert.deepEqual(
    rows.items.map((event) => [
      event.title,
      event.start,
      event.end,
      event.location,
    ]),
    [['Refactor fixture', '08:07', '09:13', 'B4.10']],
  );
  const empty = (await handleLocalApi(
    '/events?from=2026-11-03&to=2026-11-03',
  )) as { items: unknown[] };
  assert.equal(empty.items.length, 0);
  const updated = (await handleLocalApi(`/events/${created.id}`, 'PATCH', {
    location: 'B3.02',
    updatedAt: created.updatedAt,
  })) as LocalEvent;
  assert.equal(updated.id, created.id);
  assert.equal(
    (await LocalDatabase.get<LocalEvent>('events', created.id))?.location,
    'B3.02',
  );
  await assert.rejects(
    handleLocalApi('/events', 'POST', {
      title: 'Invalid fixture',
      date: '2026-11-02',
      start: '09:13',
      end: '08:07',
      category: 'personal',
    }),
    { message: 'Tên, loại hoặc giờ sự kiện không hợp lệ.' },
  );
  assert.deepEqual(await handleLocalApi(`/events/${created.id}`, 'DELETE'), {
    ok: true,
  });
});

test('catalog facade preserves enrichment, paging defaults and missing-record errors', async () => {
  const result = (await handleLocalApi(
    '/courses?q=IS216&page=bad&pageSize=0',
  )) as {
    page: number;
    pageSize: number;
    items: { code: string; technologies: unknown }[];
  };
  assert.equal(result.page, 1);
  assert.equal(result.pageSize, 20);
  assert.equal(result.items[0]?.code, 'IS216');
  assert.deepEqual(result.items[0]?.technologies, [
    { id: 'java', name: 'Java' },
  ]);
  await assert.rejects(handleLocalApi('/courses/DOES-NOT-EXIST'), {
    message: 'Không tìm thấy môn học.',
  });
});

test('goal facade keeps journals independent of check-in removal and persists changes', async () => {
  const goal = (await handleLocalApi('/goals', 'POST', {
    title: 'Refactor fixture',
    startDate: '2020-01-01',
    endDate: '2099-12-31',
    color: 'blue',
    reminder: false,
  })) as LocalGoal;
  const path = `/goals/${goal.id}`;
  assert.deepEqual(await handleLocalApi(`${path}/checkins/2020-01-02`, 'PUT'), {
    ok: true,
  });
  assert.deepEqual(
    await handleLocalApi(`${path}/journal/2020-01-02`, 'PUT', {
      note: 'Keep this note',
      rating: 8,
    }),
    { ok: true },
  );
  await handleLocalApi(`${path}/checkins/2020-01-02`, 'DELETE');
  const saved = await LocalDatabase.get<LocalGoal>('goals', goal.id);
  assert.equal(
    saved?.entries.find((entry) => entry.date === '2020-01-02')?.note,
    'Keep this note',
  );
  assert.equal(
    saved?.entries.find((entry) => entry.date === '2020-01-02')?.checkedIn,
    false,
  );
  await assert.rejects(
    handleLocalApi(`${path}/journal/2020-01-02`, 'PUT', { rating: 11 }),
    {
      message: 'Điểm tự đánh giá phải từ 1 đến 10.',
    },
  );
});
