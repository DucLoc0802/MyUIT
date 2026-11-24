import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CalendarEvent } from '../calendar/calendar-event.types.ts';
import {
  personalClassCardData,
  eventPeriods,
  weekdayName,
  shortDate,
  type ImportedClass,
} from './personal-timetable.ts';
const source: ImportedClass = {
  importId: 'fixture',
  code: 'SYN.R11.1',
  courseCode: 'SYN',
  name: 'Synthetic',
  component: 'practice',
  parentClassCode: 'SYN.R11',
  format: 'HT1',
  lecturer: 'Synthetic lecturer',
  periods: [1, 2, 3, 4, 5],
  start: '07:30',
  end: '11:25',
  sourceDate: '2026-10-14',
  startDate: '2026-09-01',
  endDate: '2026-12-31',
};
const event: CalendarEvent = {
  id: 'fixture',
  title: 'SYN.R11.1 · Synthetic',
  date: '2026-10-14',
  start: '07:30',
  end: '11:25',
  category: 'class',
  location: 'LAB',
  timezone: 'Asia/Ho_Chi_Minh',
  importedClass: source,
};
test('personal timetable respects actual events/dates and source periods without regenerating semester meetings', () => {
  assert.deepEqual(eventPeriods(event), [1, 2, 3, 4, 5]);
  assert.deepEqual(
    eventPeriods({ ...event, start: '18:00', end: '20:00' }),
    [],
  );
  assert.deepEqual(
    eventPeriods({ ...event, start: '13:00', end: '15:25' }),
    [6, 7, 8],
  );
  assert.equal(weekdayName('2026-10-12'), 'Thứ Hai');
  assert.equal(shortDate('2026-10-12'), '12/10');
});
test('academic card presentation keeps actual source metadata, current location and occurrence clocks', () => {
  const original = structuredClone(event);
  const card = personalClassCardData({
    ...event,
    location: 'Phòng đã chỉnh sửa',
  });
  assert.equal(card.section, source);
  assert.equal(card.section.code, 'SYN.R11.1');
  assert.equal(card.section.format, 'HT1');
  assert.equal(card.location, 'Phòng đã chỉnh sửa');
  assert.deepEqual(card.periods, [1, 2, 3, 4, 5]);
  assert.match(card.label, /07:30–11:25/);
  assert.deepEqual(event, original);
});
test('academic card presentation does not invent missing codes, lecturers or practice groups', () => {
  const manual = personalClassCardData({
    ...event,
    importedClass: undefined,
    title: 'Buổi học của tôi',
    location: '',
  });
  assert.equal(manual.section.code, '');
  assert.equal(manual.section.name, 'Buổi học của tôi');
  assert.equal(manual.section.lecturer, '');
  assert.equal(manual.location, '');
  const missing = personalClassCardData({
    ...event,
    importedClass: { ...source, lecturer: '', format: '' },
  });
  assert.equal(missing.section.format, '');
  assert.equal(missing.section.lecturer, '');
});
test('a changed occurrence uses its actual period mapping without mutating provenance or confirmation', () => {
  const confirmation = { state: 'confirmed' as const, groups: [] };
  const edited = {
    ...event,
    start: '13:00',
    end: '15:25',
    importedClass: { ...source, confirmation },
  };
  const card = personalClassCardData(edited);
  assert.deepEqual(card.periods, [6, 7, 8]);
  assert.deepEqual(edited.importedClass.periods, [1, 2, 3, 4, 5]);
  assert.equal(card.section, edited.importedClass);
  assert.equal(edited.importedClass.confirmation, confirmation);
  assert.equal(edited.start, '13:00');
});
