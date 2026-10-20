import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Workbook } from 'exceljs';
import {
  parseTimetable,
  parsePeriods,
  sectionOccurrences,
} from '../src/timetable/timetable.rules';
import { timetableFixture } from './timetable.fixture';
test('UIT reader preserves paired days/rooms, owner times and raw class metadata', async () => {
  const sections = await parseTimetable(await timetableFixture(), 45);
  assert.equal(sections.length, 4);
  const theory = sections.find((s) => s.code === 'SYN001.R11')!;
  assert.equal(theory.raw.TIET, '45, 123');
  assert.deepEqual(
    theory.meetings.map((m) => [m.weekday, m.start, m.end, m.location]),
    [
      [2, '09:55', '11:25', 'A1'],
      [4, '07:30', '09:45', 'B2'],
    ],
  );
  const occurrences = sectionOccurrences(theory);
  assert.equal(occurrences.length, 10);
  assert.equal(occurrences[0]?.date, '2026-09-08');
});
test('HT1 alternates from NBD week, includes actual weekdays and converts zero to period ten', async () => {
  const section = (await parseTimetable(await timetableFixture(), 45)).find(
    (s) => s.format === 'HT1',
  )!;
  assert.equal(section.theoryCode, 'SYN001.R11');
  assert.deepEqual(parsePeriods('67890'), [6, 7, 8, 9, 10]);
  assert.deepEqual(parsePeriods('12'), [1, 2]);
  assert.equal(section.meetings[0]?.end, '16:55');
  assert.deepEqual(
    sectionOccurrences(section).map((o) => o.date),
    ['2026-09-23', '2026-10-07', '2026-10-21'],
  );
  section.startDate = '2026-09-24';
  assert.equal(sectionOccurrences(section)[0]?.date, '2026-10-07');
});
test('HT2 has no fabricated occurrences; unsupported evening periods block the whole class', async () => {
  const sections = await parseTimetable(await timetableFixture(), 45);
  const ht2 = sections.find((s) => s.format === 'HT2')!;
  assert.equal(ht2.scheduleStatus, 'lecturer_arranged');
  assert.deepEqual(sectionOccurrences(ht2), []);
  const evening = sections.find((s) => s.code === 'SYN003.R11')!;
  assert.equal(evening.scheduleStatus, 'needs_review');
  assert.match(evening.issues[0]!, /12–14/);
  assert.deepEqual(sectionOccurrences(evening), []);
});
test('wrong workbook, invalid dates, formulas and mismatched paired schedules never fabricate times', async () => {
  await assert.rejects(parseTimetable(Buffer.from('not excel'), 45));
  await assert.rejects(parseTimetable(await timetableFixture(), 50));
  const book = new Workbook();
  await book.xlsx.load(new Uint8Array(await timetableFixture()).buffer);
  const sheet = book.getWorksheet('TKB LT')!;
  sheet.getRow(2).getCell(9).value = '2026-02-30';
  let sections = await parseTimetable(
    Buffer.from(await book.xlsx.writeBuffer()),
    45,
  );
  assert.equal(sections[0]?.scheduleStatus, 'needs_review');
  sheet.getRow(2).getCell(9).value = '2026-09-07';
  sheet.getRow(2).getCell(6).value = { formula: '1+2', result: 3 };
  sections = await parseTimetable(
    Buffer.from(await book.xlsx.writeBuffer()),
    45,
  );
  assert.equal(sections[0]?.scheduleStatus, 'needs_review');
  sheet.getRow(2).getCell(6).value = '123';
  sections = await parseTimetable(
    Buffer.from(await book.xlsx.writeBuffer()),
    45,
  );
  assert.equal(sections[0]?.scheduleStatus, 'needs_review');
  book.removeWorksheet('TKB TH');
  await assert.rejects(
    parseTimetable(Buffer.from(await book.xlsx.writeBuffer()), 45),
  );
});
