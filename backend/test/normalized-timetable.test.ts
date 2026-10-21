import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Workbook } from 'exceljs';
import { readTimetableWorkbook } from '../src/timetable/timetable-workbook';
import { sectionOccurrences } from '../src/timetable/timetable-core';
import { validateNormalizedSource } from '../src/timetable/normalized-import';
import {
  validateWorkbookArchive,
  MAX_WORKBOOK_BYTES,
} from '../src/timetable/workbook-limits';
import {
  parseTimetable as legacy,
  sectionOccurrences as legacyOccurrences,
} from './timetable-legacy.fixture';
import { timetableFixture, timetableHeaders } from './timetable.fixture';
const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
for (const name of [
  'uit-timetable',
  'registration-planner',
  'section-groups',
  'semester-timetable',
]) {
  test(`shared workbook reader matches original complete sections and occurrences: ${name}`, async () => {
    const data = readFileSync(
      resolve(__dirname, '../../../contracts/fixtures', `${name}.sample.xlsx`),
    );
    const expected = await legacy(data, 45);
    const actual = await readTimetableWorkbook(data);
    assert.deepEqual(plain(actual.sections), plain(expected));
    assert.deepEqual(
      actual.sections.flatMap(sectionOccurrences),
      expected.flatMap(legacyOccurrences),
    );
    assert.deepEqual(
      plain(validateNormalizedSource(plain(actual.sheets)).sections),
      plain(expected),
    );
  });
}
test('offset headers, dates, Unicode, rich text and formula cells preserve original semantics', async () => {
  const book = new Workbook();
  await book.xlsx.load(new Uint8Array(await timetableFixture()).buffer);
  const sheet = book.getWorksheet('TKB LT')!;
  sheet.getCell('C2').value = {
    richText: [{ text: 'Lập trình ' }, { text: 'Tiếng Việt 🧪' }],
  };
  sheet.getCell('I2').value = new Date('2026-09-07T00:00:00Z');
  sheet.getCell('F3').value = { formula: '1+2', result: 3 };
  sheet.spliceRows(1, 0, ['Tiêu đề'], []);
  const data = Buffer.from(await book.xlsx.writeBuffer());
  assert.deepEqual(
    plain((await readTimetableWorkbook(data)).sections),
    plain(await legacy(data, 45)),
  );
});
test('invalid archive, oversized input, missing sheets/columns, duplicate rows and empty catalogs fail explicitly', async () => {
  assert.throws(
    () => validateWorkbookArchive(new Uint8Array(MAX_WORKBOOK_BYTES + 1)),
    /2 MB/,
  );
  await assert.rejects(
    readTimetableWorkbook(Buffer.from('PK invalid workbook')),
    /Excel/,
  );
  const book = new Workbook();
  for (const name of ['TKB LT', 'TKB TH'])
    book.addWorksheet(name).addRow(timetableHeaders);
  const bytes = async () => new Uint8Array(await book.xlsx.writeBuffer());
  await assert.rejects(
    readTimetableWorkbook(await bytes()),
    /Không tìm thấy lớp/,
  );
  book.getWorksheet('TKB LT')!.getCell('A1').value = 'NOT_MAMH';
  await assert.rejects(readTimetableWorkbook(await bytes()), /thiếu tiêu đề/);
  book.removeWorksheet('TKB TH');
  book.getWorksheet('TKB LT')!.getCell('A1').value = 'MAMH';
  await assert.rejects(readTimetableWorkbook(await bytes()), /Cần sheet/);
  await book.xlsx.load(new Uint8Array(await timetableFixture()).buffer);
  const sheet = book.getWorksheet('TKB LT')!;
  sheet.addRow(sheet.getRow(2).values);
  await assert.rejects(readTimetableWorkbook(await bytes()), /Mã lớp trùng/);
});
test('archive resource budget fails before decompression', async () => {
  const bytes = new Uint8Array(await timetableFixture());
  const view = new DataView(bytes.buffer);
  for (let offset = 0; offset < bytes.length - 46; offset++) {
    if (view.getUint32(offset, true) === 0x02014b50) {
      view.setUint32(offset + 24, 33 * 1024 * 1024, true);
      break;
    }
  }
  assert.throws(() => validateWorkbookArchive(bytes), /32 MB/);
});
test('JSON source rejects tampering, missing columns, invalid types, duplicate identifiers and unreasonable records', async () => {
  const { sheets } = await readTimetableWorkbook(await timetableFixture());
  const mutate = (fn: (s: typeof sheets) => void) => {
    const s = plain(sheets);
    fn(s);
    return s;
  };
  assert.throws(
    () =>
      validateNormalizedSource(
        mutate((s) => {
          Object.assign(s[0]!.rows[0]!, { meetings: [] });
        }),
      ),
    /Cấu trúc/,
  );
  assert.throws(
    () =>
      validateNormalizedSource(
        mutate((s) => {
          delete s[0]!.rows[0]!.raw.THU;
        }),
      ),
    /Thiếu cột/,
  );
  assert.throws(
    () =>
      validateNormalizedSource(
        mutate((s) => {
          s[0]!.rows[0]!.raw.MAMH = 123 as unknown as string;
        }),
      ),
    /Giá trị/,
  );
  assert.throws(
    () =>
      validateNormalizedSource(
        mutate((s) => {
          s[0]!.rows[1]!.raw.MALOP = s[0]!.rows[0]!.raw.MALOP!;
        }),
      ),
    /Mã lớp trùng/,
  );
  assert.throws(
    () =>
      validateNormalizedSource(
        mutate((s) => {
          s[0]!.rows = Array(6000).fill(s[0]!.rows[0]);
        }),
      ),
    /số dòng/,
  );
  assert.throws(
    () =>
      validateNormalizedSource(
        mutate((s) => {
          s[0]!.rows[0]!.raw.TENMH = 'a'.repeat(2001);
        }),
      ),
    /Giá trị/,
  );
  assert.throws(
    () =>
      validateNormalizedSource(
        JSON.parse(JSON.stringify(sheets).replace('"MAMH":', '"__proto__":')),
      ),
    /Thiếu cột|Giá trị/,
  );
  const forged = mutate((s) => {
    s[0]!.rows[0]!.raw.THU = '9';
  });
  assert.equal(
    validateNormalizedSource(forged).sections[0]?.scheduleStatus,
    'needs_review',
  );
});
