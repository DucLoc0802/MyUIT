import { Workbook } from 'exceljs';
export const timetableHeaders = [
  'MAMH',
  'MALOP',
  'TENMH',
  'HTGD',
  'THU',
  'TIET',
  'CACHTUAN',
  'PHONGHOC',
  'NBD',
  'NKT',
  'MA LOP LT',
  'TENGV',
  'SOTC',
  'HOCKY',
  'NAMHOC',
];
export async function timetableFixture() {
  const book = new Workbook();
  const theory = book.addWorksheet('TKB LT');
  const practice = book.addWorksheet('TKB TH');
  for (const sheet of [theory, practice]) sheet.addRow(timetableHeaders);
  theory.addRow([
    'SYN001',
    'SYN001.R11',
    'Synthetic theory',
    'LT',
    '3, 5',
    '45, 123',
    1,
    'A1, B2',
    '2026-09-07',
    '2026-10-10',
    '',
    'Synthetic teacher',
    3,
    1,
    2026,
  ]);
  practice.addRow([
    'SYN001',
    'SYN001.R11.1',
    'Synthetic practice',
    'HT1',
    4,
    '67890',
    2,
    'LAB',
    '2026-09-21',
    '2026-10-31',
    'SYN001.R11',
    'Synthetic teacher',
    1,
    1,
    2026,
  ]);
  practice.addRow([
    'SYN002',
    'SYN002.R11.1',
    'Synthetic flexible practice',
    'HT2',
    '',
    '',
    1,
    '',
    '2026-09-07',
    '2026-12-26',
    'SYN002.R11',
    'Synthetic teacher',
    1,
    1,
    2026,
  ]);
  theory.addRow([
    'SYN003',
    'SYN003.R11',
    'Synthetic evening',
    'LT',
    '2, 6',
    '121314, 1213',
    1,
    'A1',
    '2026-09-07',
    '2026-12-26',
    '',
    'Synthetic teacher',
    3,
    1,
    2026,
  ]);
  return Buffer.from(await book.xlsx.writeBuffer());
}

export async function sectionGroupFixture() {
  const book = new Workbook();
  const theory = book.addWorksheet('TKB LT'),
    practice = book.addWorksheet('TKB TH');
  for (const sheet of [theory, practice]) sheet.addRow(timetableHeaders);
  const add = (
    code: string,
    format: string,
    day: string,
    periods: string,
    parent = '',
    course = code.split('.')[0]!,
    credits = format === 'LT' ? 3 : 1,
  ) => {
    (format === 'LT' ? theory : practice).addRow([
      course,
      code,
      'Synthetic web application development',
      format,
      day,
      periods,
      1,
      format === 'LT' ? 'B4.10' : 'LAB',
      '2026-09-07',
      '2026-10-10',
      parent,
      'Synthetic lecturer',
      credits,
      1,
      2026,
    ]);
  };
  add('PAIR001.R11', 'LT', '3', '123');
  add('PAIR001.R12', 'LT', '5', '123');
  add('PAIR001.R110', 'LT', '2', '678');
  add('PAIR001.R11.1', 'HT1', '4', '12345', 'PAIR001.R11');
  add('PAIR001.R11.2', 'HT2', '', '', 'PAIR001.R11');
  add('PAIR001.R12.1', 'HT1', '6', '123', 'PAIR001.R12');
  add('PAIR001.R110.1', 'HT1', '7', '123', 'PAIR001.R110');
  add('ONLY001.R11', 'LT', '3', '678', '', 'ONLY001', 2);
  add('BAD001.R11', 'LT', '2', '123');
  add('BAD001.R11.1', 'HT1', '4', '678', 'BAD001.R12');
  add('PAIR001.R11.3', 'HT1', '6', '678', 'PAIR001.R11', 'OTHER001');
  return Buffer.from(await book.xlsx.writeBuffer());
}
