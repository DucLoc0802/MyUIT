import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import {
  scheduleRows,
  schedulePlacement,
  scheduleClusters,
} from './unified-schedule.ts';
import { eveningDays } from '../../domain/timetable/evening-schedule.ts';
const event = (
  id: string,
  start: string,
  end: string,
  date = '2026-10-23',
): CalendarEvent => ({
  id,
  title: id,
  start,
  end,
  date,
  category: 'personal',
  location: '',
});

test('arbitrary clocks use touched periods without rounding actual intervals', () => {
  const talk = event('Talk Show', '07:00', '11:00');
  const before = structuredClone(talk);
  const rows = scheduleRows([talk]);
  assert.equal(rows.length, 10);
  assert.deepEqual(schedulePlacement(talk, rows), { first: 0, last: 4 });
  assert.deepEqual(talk, before);
  assert.equal(rows[4]!.number, 5);
});
test('early, lunch, short breaks and late afternoon have integrated slots with half-open boundaries', () => {
  const cases = [
    event('early', '07:00', '07:30'),
    event('break-am', '09:55', '10:05'),
    event('lunch', '12:00', '12:45'),
    event('break-pm', '15:25', '15:35'),
    event('late', '17:10', '18:00'),
  ];
  const rows = scheduleRows(cases);
  assert.equal(rows.length, 15);
  for (const item of cases) {
    const slot = schedulePlacement(item, rows)!;
    assert.equal(slot.first, slot.last);
    assert.equal(rows[slot.first]!.number, undefined);
    assert.ok(
      item.start >= rows[slot.first]!.start && item.end <= rows[slot.last]!.end,
    );
  }
  const boundary = event('boundary', '08:20', '09:05');
  const position = schedulePlacement(boundary, rows)!;
  assert.equal(rows[position.first]!.number, 2);
  assert.equal(position.first, position.last);
});
test('cross-region intervals and Sundays are represented once, preserving IDs and source metadata', () => {
  const cases = [
    event('morning-lunch', '11:00', '14:00'),
    event('evening-cross', '17:30', '18:30'),
    event('night', '19:00', '21:00'),
    event('Sunday', '10:00', '11:00', '2026-10-25'),
  ];
  const original = structuredClone(cases);
  const rows = scheduleRows(cases);
  const daytime = scheduleClusters(cases, rows).flatMap(
    (cluster) => cluster.events,
  );
  const night = eveningDays(cases, ['2026-10-23', '2026-10-25']).flatMap(
    (day) => day.all,
  );
  assert.deepEqual(
    [...daytime, ...night].map((item) => item.id).sort(),
    cases.map((item) => item.id).sort(),
  );
  assert.equal(
    new Set([...daytime, ...night].map((item) => item.id)).size,
    cases.length,
  );
  assert.equal(schedulePlacement(cases[1]!, rows), null);
  assert.deepEqual(cases, original);
});
test('overlap clusters retain every event alongside integrated auxiliary slots', () => {
  const cases = Array.from({ length: 6 }, (_, i) =>
    event(`overlap-${i}`, '07:30', '10:45'),
  );
  cases.push(event('lunch', '12:00', '12:45'));
  const rows = scheduleRows(cases);
  const clusters = scheduleClusters(cases, rows);
  assert.equal(clusters[0]!.events.length, 6);
  assert.equal(clusters.flatMap((cluster) => cluster.events).length, 7);
});

test('imported source spans remain authoritative until actual clocks change, without rewriting provenance', () => {
  const source: CalendarEvent = {
    ...event('source', '07:30', '11:25'),
    category: 'class',
    timezone: 'Asia/Ho_Chi_Minh',
    importedClass: {
      importId: 'synthetic',
      code: 'SYN.R11.1',
      courseCode: 'SYN',
      name: 'Synthetic',
      component: 'practice',
      parentClassCode: 'SYN.R11',
      format: 'HT1',
      lecturer: '',
      periods: [1, 2, 3, 4, 5],
      start: '07:30',
      end: '11:25',
      sourceDate: '2026-10-23',
      startDate: '2026-10-01',
      endDate: '2026-10-31',
    },
  };
  const before = structuredClone(source);
  const changed = { ...source, start: '12:00', end: '12:30' };
  const rows = scheduleRows([
    source,
    event('break', '09:55', '10:05'),
    changed,
  ]);
  const sourcePosition = schedulePlacement(source, rows)!;
  assert.equal(rows[sourcePosition.first]!.number, 1);
  assert.equal(rows[sourcePosition.last]!.number, 5);
  assert.equal(sourcePosition.last - sourcePosition.first + 1, 6);
  const changedPosition = schedulePlacement(changed, rows)!;
  assert.equal(rows[changedPosition.first]!.key, 'midday');
  assert.equal(changed.importedClass, source.importedClass);
  assert.deepEqual(source, before);
});
