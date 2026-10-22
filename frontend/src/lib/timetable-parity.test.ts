import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readTimetableWorkbook } from '../domain/timetable/timetable-workbook.ts';
import { validateNormalizedSource } from '../domain/timetable/normalized-import.ts';
import { sectionOccurrences } from '../domain/timetable/timetable-core.ts';
import {
  parseTimetable,
  sectionOccurrences as legacyOccurrences,
} from '../../test-support/legacy/timetable.reader.ts';
import { annotateSections } from './section-groups.ts';
for (const name of [
  'section-groups',
  'registration-planner',
  'semester-timetable',
  'uit-timetable',
]) {
  test(`frontend timetable matches frozen legacy rules and source roundtrip: ${name}`, async () => {
    const bytes = await readFile(
      new URL(
        `../../../contracts/fixtures/${name}.sample.xlsx`,
        import.meta.url,
      ),
    );
    const current = await readTimetableWorkbook(bytes);
    const legacy = await parseTimetable(bytes, 45);
    assert.deepEqual(
      JSON.parse(JSON.stringify(current.sections)),
      JSON.parse(JSON.stringify(legacy)),
    );
    assert.deepEqual(
      annotateSections(current.sections),
      annotateSections(validateNormalizedSource(current.sheets).sections),
    );
    assert.deepEqual(
      current.sections.flatMap(sectionOccurrences),
      legacy.flatMap(legacyOccurrences),
    );
  });
}
