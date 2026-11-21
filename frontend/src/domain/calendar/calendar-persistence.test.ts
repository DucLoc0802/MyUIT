import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LocalDatabase } from '../../local-db/database.ts';
import {
  IcsRepository,
  previewIcs,
} from '../../local-db/repositories/ics.repository.ts';
import { ActivityRepository } from '../../local-db/repositories/activity.repository.ts';
import { ImportsRepository } from '../../local-db/repositories/imports.repository.ts';
import type { LocalEvent, LocalTimetableImport } from '../../local-db/types.ts';
import { parseIcs, expandIcs } from './ics-calendar.ts';
import { BackupService } from '../../lib/backup.ts';
import { expandLocalCalendar } from './local-calendar.ts';
const source: LocalTimetableImport = {
  id: 'source',
  kind: 'ics',
  fileName: 'synthetic.ics',
  importedAt: '2026-11-18T00:00:00Z',
  sections: [],
};
const fixture = (time = '073000', sequence = 0) =>
  `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:synthetic\r\nDTSTART:20261116T${time}\r\nDTEND:20261116T090000\r\nSUMMARY:Buổi học thử\r\nSEQUENCE:${sequence}\r\nRRULE:FREQ=WEEKLY;COUNT=4\r\nEND:VEVENT\r\nEND:VCALENDAR`;
const raw = () => LocalDatabase.getAll<LocalEvent>('events');
async function importFile(text = fixture()) {
  return IcsRepository.commit(
    source,
    previewIcs(parseIcs(text, source.id), await raw()),
  );
}
beforeEach(async () => {
  await LocalDatabase.clearAll();
});
test('ICS import is durable, stable and idempotent; revised data updates the same series', async () => {
  assert.deepEqual(await importFile(), { added: 1, updated: 0, skipped: 0 });
  assert.deepEqual(await importFile(), { added: 0, updated: 0, skipped: 1 });
  const initial = (await raw())[0]!;
  assert.deepEqual(await importFile(fixture('080000', 1)), {
    added: 0,
    updated: 1,
    skipped: 0,
  });
  assert.equal((await raw())[0]!.id, initial.id);
  assert.equal((await raw())[0]!.start, '08:00');
  assert.equal(await ImportsRepository.getLatestImport(), null);
});
test('stale ICS preview cannot overwrite a concurrent edit; transaction rollback preserves source', async () => {
  await importFile();
  const previous = (await raw())[0]!;
  const preview = previewIcs(
    parseIcs(fixture('080000', 1), 'source'),
    await raw(),
  );
  await LocalDatabase.put('events', {
    ...previous,
    updatedAt: 'changed-in-another-tab',
  });
  await assert.rejects(IcsRepository.commit(source, preview), /tab khác/);
  assert.equal((await raw())[0]!.start, '07:30');
});
test('manual occurrence edits and completion survive reimport; cancelling one keeps all other instances', async () => {
  await importFile();
  const original = (await raw())[0]!;
  const occurrence = expandIcs(original, '2026-11-16', '2026-11-16')[0]!;
  await ActivityRepository.save(
    { ...occurrence, title: 'Tên cá nhân' },
    original.updatedAt,
  );
  assert.equal(
    expandIcs((await raw())[0]!, '2026-11-16', '2026-11-16')[0]!.title,
    'Tên cá nhân',
  );
  const preview = previewIcs(
    parseIcs(fixture('080000', 1), 'source'),
    await raw(),
  );
  assert.equal(preview[0]!.action, 'skip');
  preview[0]!.action = 'save';
  await IcsRepository.commit(source, preview);
  assert.equal(
    expandIcs((await raw())[0]!, '2026-11-16', '2026-11-16')[0]!.title,
    'Tên cá nhân',
  );
  await ActivityRepository.remove(
    expandIcs((await raw())[0]!, '2026-11-16', '2026-11-16')[0]!,
  );
  assert.equal(
    expandIcs((await raw())[0]!, '2026-11-01', '2026-12-31').length,
    3,
  );
});
test('explicit linking avoids duplicate visual blocks; source removal preserves confirmed class and unrelated activity', async () => {
  const registered: LocalEvent = {
    id: 'registered',
    title: 'Buổi học thử',
    category: 'class',
    date: '2026-11-16',
    start: '07:30',
    end: '09:00',
    location: '',
  };
  await LocalDatabase.put('events', registered);
  const preview = previewIcs(parseIcs(fixture(), 'source'), await raw());
  assert.equal(preview[0]!.status, 'Có thể trùng');
  assert.equal(preview[0]!.action, 'skip');
  preview[0]!.action = 'link';
  await IcsRepository.commit(source, preview);
  assert.equal(
    expandLocalCalendar(await raw(), '2026-11-16', '2026-11-16').items.length,
    1,
  );
  await LocalDatabase.delete('events', registered.id);
  assert.equal(
    expandLocalCalendar(await raw(), '2026-11-16', '2026-11-16').items[0]!.ics
      ?.sourceId,
    'source',
  );
  assert.equal(
    BackupService.validateBackup(await BackupService.exportBackupObject())
      .valid,
    true,
  );
  await LocalDatabase.put('events', registered);
  await ActivityRepository.save({
    id: 'task',
    title: 'Bài tập',
    category: 'personal',
    kind: 'deadline',
    date: '2026-11-16',
    start: '23:59',
    end: '23:59',
    location: '',
    completedAt: '2026-11-15T12:00:00Z',
  });
  await IcsRepository.removeSource('source');
  assert.deepEqual((await raw()).map((e) => e.id).sort(), [
    'registered',
    'task',
  ]);
});
test('JSON and encoded TXT round trips preserve ICS rules, IDs, completion, source and edits', async () => {
  await importFile();
  await ActivityRepository.save({
    id: 'deadline',
    title: 'Nộp bài',
    category: 'personal',
    kind: 'deadline',
    schemaVersion: 2,
    date: '2026-11-16',
    start: '00:00',
    end: '00:00',
    priority: 'high',
    completedAt: '2026-11-15T12:00:00Z',
    location: '',
  });
  const occurrence = expandIcs(
    (await raw())[0]!.ics ? (await raw())[0]! : (await raw())[1]!,
    '2026-11-16',
    '2026-11-16',
  )[0]!;
  await ActivityRepository.save({
    ...occurrence,
    description: 'Ghi chú cá nhân',
  });
  for (const format of ['json', 'txt']) {
    const before = await BackupService.exportBackupObject();
    const text =
      format === 'json'
        ? await BackupService.exportBackup()
        : await BackupService.exportTxtBackup();
    const checked = BackupService.validateBackup(text);
    assert.equal(checked.valid, true, JSON.stringify(checked.errors));
    await LocalDatabase.clearAll();
    const restored = await BackupService.restoreBackup(checked.payload!);
    assert.equal(restored.success, true, JSON.stringify(restored));
    const after = await BackupService.exportBackupObject();
    assert.deepEqual(
      JSON.parse(JSON.stringify(after.data)),
      JSON.parse(JSON.stringify(before.data)),
    );
  }
});
test('malformed new metadata is rejected before restore and legacy activity recurrence stays intact', async () => {
  const legacy: LocalEvent = {
    id: 'legacy',
    title: 'Họp nhóm',
    category: 'meeting',
    date: '2026-11-16',
    start: '19:00',
    end: '20:00',
    location: '',
    weekdays: [1],
    recurrenceEnd: '2026-12-01',
  };
  await LocalDatabase.put('events', legacy);
  const occurrence = expandLocalCalendar([legacy], '2026-11-23', '2026-11-23')
    .items[0]!;
  await ActivityRepository.save({
    ...occurrence,
    category: 'meeting',
    kind: 'personal',
    title: 'Họp đổi giờ',
    start: '19:30',
  });
  const saved = (await raw())[0]!;
  assert.equal(saved.date, '2026-11-16');
  assert.equal(saved.exceptions?.[0]?.date, '2026-11-23');
  const backup = await BackupService.exportBackupObject();
  backup.data.events[0]!.kind = 'deadline';
  backup.data.events[0]!.completedAt = 'invalid';
  assert.equal(BackupService.validateBackup(backup).valid, false);
  assert.equal((await raw())[0]!.title, 'Họp nhóm');
});

test('edited ICS clocks and new weekly activities check actual conflicts rather than source templates', async () => {
  await importFile();
  const other: LocalEvent = {
    id: 'exam',
    title: 'Thi thử',
    category: 'personal',
    kind: 'exam',
    date: '2026-11-16',
    start: '10:00',
    end: '11:00',
    location: '',
  };
  await LocalDatabase.put('events', other);
  const imported = (await raw()).find((e) => e.ics)!;
  const occurrence = expandIcs(imported, '2026-11-16', '2026-11-16')[0]!;
  assert.equal(
    (
      await IcsRepository.conflictsFor({
        ...occurrence,
        start: '10:30',
        end: '11:30',
      })
    )[0]!.id,
    other.id,
  );
  const personal: LocalEvent = {
    id: 'weekly',
    title: 'Nhóm học',
    category: 'personal',
    kind: 'personal',
    schemaVersion: 2,
    date: '2026-11-09',
    endDate: '2026-11-09',
    start: '10:30',
    end: '11:30',
    location: '',
    weekdays: [1],
    recurrenceEnd: '2026-11-23',
  };
  assert.ok(
    (await IcsRepository.conflictsFor(personal)).some((e) => e.id === other.id),
  );
  await ActivityRepository.save(personal);
  const saved = (await raw()).find((e) => e.id === personal.id)!;
  const value = expandLocalCalendar([saved], '2026-11-23', '2026-11-23')
    .items[0]!;
  assert.equal(value.endDate, '2026-11-23');
  assert.ok(value.endsAt > value.startsAt);
});

test('cancellation-only revisions reuse known dates and never invent dates for unknown UIDs', async () => {
  const cancellation =
    'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nMETHOD:CANCEL\r\nBEGIN:VEVENT\r\nUID:synthetic\r\nSEQUENCE:1\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const candidates = parseIcs(cancellation, 'source');
  const unknown = previewIcs(candidates, []);
  assert.equal(unknown[0]!.action, 'skip');
  assert.ok(unknown[0]!.warnings.length);
  await importFile();
  const preview = previewIcs(candidates, await raw());
  assert.equal(preview[0]!.event.date, '2026-11-16');
  await IcsRepository.commit(source, preview);
  assert.equal(
    expandLocalCalendar(await raw(), '2026-11-16', '2026-12-16').items.length,
    0,
  );
});
