import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseIcs, expandIcs } from './ics-calendar.ts';
import { expandLocalCalendar } from './local-calendar.ts';
import { normalizePortalClasses } from './uit-portal-ics.ts';
import { scheduleRows, schedulePlacement } from '../../features/calendar/unified-schedule.ts';
import { ACADEMIC_PERIODS } from '../timetable/academic-periods.ts';
import { LocalDatabase } from '../../local-db/database.ts';
import {
  IcsRepository,
  previewIcs,
} from '../../local-db/repositories/ics.repository.ts';
import type { LocalEvent, LocalTimetableImport } from '../../local-db/types.ts';
import type { CalendarEvent } from './calendar-event.types.ts';
const fixture = readFileSync(
  new URL('../../lib/fixtures/uit-portal-2026.ics', import.meta.url),
  'utf8',
);
const source: LocalTimetableImport = {
  id: 'portal',
  kind: 'ics',
  fileName: 'TKB_HK1_2026-2027.ics',
  importedAt: '2026-11-19T00:00:00Z',
  sections: [],
};
const read = (raw = fixture) => parseIcs(raw, source.id);
beforeEach(async () => {
  await LocalDatabase.clearAll();
});

test('actual Portal fixture retains nine teaching series, source fields and all nine week placements', () => {
  const candidates = read();
  assert.equal(candidates.length, 9);
  for (const candidate of candidates) {
    assert.deepEqual(candidate.warnings, []);
    assert.equal(candidate.event.kind, 'teaching');
    assert.equal(candidate.event.category, 'class');
    assert.ok(candidate.event.ics?.calendar.includes('RRULE:'));
    assert.ok(candidate.event.portalClass?.lecturer);
    assert.ok(candidate.event.portalClass?.periods.length);
  }
  const events = candidates.map((c) => c.event);
  const week = expandLocalCalendar(events, '2026-11-09', '2026-11-15');
  const month = expandLocalCalendar(events, '2026-11-01', '2026-11-30');
  assert.deepEqual(week.warnings, []);
  assert.deepEqual(week.items.map((e) => e.portalClass!.code).sort(), [
    'IS207.R11',
    'IS207.R11.2',
    'IS217.R11',
    'IS336.R11',
    'IS403.R11',
    'PE231.R117',
    'SE373.R11',
    'SS003.R18',
    'SS010.R15',
  ]);
  assert.deepEqual(
    month.items.filter((e) => e.date >= '2026-11-09' && e.date <= '2026-11-15'),
    week.items,
  );
  for (const occurrence of week.items) {
    const event = occurrence as CalendarEvent;
    const rows = scheduleRows([event]);
    const placement = schedulePlacement(event, rows)!;
    assert.ok(placement);
    assert.equal(rows[placement.first]!.number, event.portalClass!.periods[0]);
    assert.equal(
      rows[placement.last]!.number,
      event.portalClass!.periods.at(-1),
    );
  }
  const physical = week.items.find(
    (e) => e.portalClass!.code === 'PE231.R117',
  )!;
  assert.equal(physical.start, '15:25');
  assert.equal(physical.end, '17:00');
  assert.deepEqual(physical.importedClass!.periods, [9, 10]);
  assert.equal(
    expandLocalCalendar(events, '2026-11-16', '2026-11-22').items.length,
    8,
  );
  const practice = events.find((e) => e.portalClass?.code === 'IS207.R11.2')!;
  assert.deepEqual(
    expandIcs(practice, '2026-11-09', '2026-11-29').map((e) => e.date),
    ['2026-11-09', '2026-11-23'],
  );
});

test('Portal classification prioritizes explicit metadata and exact catalog; suffix alone stays neutral', () => {
  const candidates = read();
  const practice = candidates.find(
    (c) => c.event.portalClass?.code === 'IS207.R11.2',
  )!.event;
  assert.equal(practice.portalClass!.evidence, 'paired-recurrence');
  assert.equal(practice.portalClass!.component, 'practice');
  assert.equal(
    normalizePortalClasses([practice])[0]!.portalClass!.component,
    'other',
  );
  const catalog = [{ code: 'IS207.R11.2', courseCode: 'IS207', format: 'HT1' }];
  const mapped = normalizePortalClasses([practice], catalog)[0]!;
  assert.equal(mapped.portalClass!.format, 'HT1');
  assert.equal(mapped.portalClass!.evidence, 'catalog');
  const conflict = normalizePortalClasses(
    [practice],
    [...catalog, { ...catalog[0]!, format: 'LT' }],
  )[0]!;
  assert.equal(conflict.portalClass!.component, 'other');
  const explicit = read(
    fixture.replace(
      'UID:110061-2-1-@portal.uit.edu.vn',
      'X-UIT-CLASS-TYPE:TH\nUID:110061-2-1-@portal.uit.edu.vn',
    ),
  );
  assert.equal(
    normalizePortalClasses(
      explicit.map((c) => c.event),
      catalog,
    ).find((e) => e.portalClass?.code === 'IS207.R11.2')!.portalClass!.format,
    'TH',
  );
  assert.equal(
    candidates.find((c) => c.event.portalClass?.code === 'SE373.R11')!.event
      .portalClass!.component,
    'other',
  );
});

test('unknown periods and malformed source entries retain other classes and safe clock placement', () => {
  const raw = fixture
    .replace('Tiết 9-10', 'Tiết 12-14')
    .replace('UID:110410-5-6-@portal.uit.edu.vn', '');
  const candidates = read(raw);
  assert.equal(candidates.length, 9);
  assert.equal(candidates.filter((c) => c.warnings.length).length, 1);
  const valid = candidates
    .filter((c) => !c.warnings.length)
    .map((c) => c.event);
  const week = expandLocalCalendar(valid, '2026-11-09', '2026-11-15');
  assert.equal(week.items.length, 8);
  const event = week.items.find(
    (e) => e.portalClass?.code === 'PE231.R117',
  )! as CalendarEvent;
  assert.deepEqual(event.importedClass!.periods, []);
  assert.ok(schedulePlacement(event, scheduleRows([event])));
});

test('existing Portal imports normalize read-only, preserving overrides, timestamps, links and unrelated records', async () => {
  const legacy = read().map((c) => {
    const { portalClass: _, ...event } = c.event;
    void _;
    return {
      ...event,
      kind: 'personal' as const,
      category: 'class' as const,
      updatedAt: 'legacy-timestamp',
      ics: {
        ...event.ics!,
        calendar: event.ics!.calendar.replace(/^PRODID:.*\r?\n/m, ''),
        linkedEventIds: ['unrelated'],
        overrides: {
          '2026-11-09T07:30:00': {
            title: 'Tên riêng',
            location: 'Phòng riêng',
          },
        },
      },
    };
  });
  const manual: LocalEvent = {
    id: 'manual',
    title: 'Lớp tự tạo',
    category: 'class',
    date: '2026-11-09',
    start: '18:00',
    end: '19:00',
    location: '',
  };
  for (const event of [...legacy, manual])
    await LocalDatabase.put('events', event);
  const before = await LocalDatabase.getAll<LocalEvent>('events');
  const normalized = normalizePortalClasses(before);
  assert.deepEqual(normalizePortalClasses(normalized), normalized);
  assert.equal(normalized.filter((e) => e.kind === 'teaching').length, 9);
  const week = expandLocalCalendar(before, '2026-11-09', '2026-11-15');
  assert.equal(week.items.filter((e) => e.portalClass).length, 9);
  assert.ok(
    week.items.some(
      (e) => e.title === 'Tên riêng' && e.location === 'Phòng riêng',
    ),
  );
  assert.deepEqual(await LocalDatabase.getAll('events'), before);
  for (const event of normalized.filter((e) => e.ics)) {
    const original = before.find((e) => e.id === event.id)!;
    assert.equal(event.updatedAt, original.updatedAt);
    assert.deepEqual(event.ics, original.ics);
  }
  assert.deepEqual(
    normalized.find((e) => e.id === 'manual'),
    manual,
  );
});

test('Portal reimport and source revisions preserve identity, confirmed/manual events and personal edits', async () => {
  const raw = () => LocalDatabase.getAll<LocalEvent>('events');
  assert.deepEqual(
    await IcsRepository.commit(source, previewIcs(read(), await raw())),
    { added: 9, updated: 0, skipped: 0 },
  );
  assert.deepEqual(
    await IcsRepository.commit(source, previewIcs(read(), await raw())),
    { added: 0, updated: 0, skipped: 9 },
  );
  const previous = (await raw()).find(
    (e) => e.portalClass?.code === 'IS207.R11',
  )!;
  await LocalDatabase.put('events', {
    ...previous,
    ics: {
      ...previous.ics!,
      userModified: true,
      overrides: { '2026-11-09T13:00:00': { location: 'Phòng riêng' } },
    },
  });
  const manual: LocalEvent = {
    id: 'confirmed',
    title: 'Giữ nguyên',
    category: 'class',
    date: '2026-11-09',
    start: '18:00',
    end: '19:00',
    location: '',
    registrationPlanIds: ['plan'],
  };
  await LocalDatabase.put('events', manual);
  const revised = read(
    fixture
      .replace('LOCATION:B4.10', 'LOCATION:B4.11')
      .replace('LOCATION:B3.12', 'LOCATION:B3.13'),
  );
  const preview = previewIcs(revised, await raw());
  assert.equal(preview.find((r) => r.event.id === previous.id)!.action, 'skip');
  await IcsRepository.commit(source, preview);
  assert.equal((await raw()).length, 10);
  assert.equal(
    (await raw()).find((e) => e.portalClass?.code === 'IS217.R11')!.location,
    'B3.13',
  );
  assert.deepEqual(
    (await raw()).find((e) => e.id === manual.id),
    manual,
  );
  assert.equal(
    (await raw()).find((e) => e.id === previous.id)!.ics!.overrides![
      '2026-11-09T13:00:00'
    ]!.location,
    'Phòng riêng',
  );
});

test('reference periods include confirmed five/ten minute breaks without rewriting ICS clocks', () => {
  for (let index = 1; index < ACADEMIC_PERIODS.length; index++) {
    const current = ACADEMIC_PERIODS[index]!,
      previous = ACADEMIC_PERIODS[index - 1]!;
    if (current.number === 6) continue;
    const minutes = (clock: string) =>
      Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
    assert.equal(
      minutes(current.start) - minutes(previous.end),
      [4, 9].includes(current.number) ? 10 : 5,
    );
  }
});
