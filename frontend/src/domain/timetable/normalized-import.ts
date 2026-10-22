// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
import {
  REQUIRED_HEADERS,
  normalizeTimetable,
  type TimetableSourceSheet,
} from './timetable-core.ts';

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function exact(value: Record<string, unknown>, keys: string[]) {
  if (
    Object.keys(value).length !== keys.length ||
    Object.keys(value).some((key) => !keys.includes(key))
  )
    throw new Error('Cấu trúc dữ liệu thời khóa biểu không hợp lệ.');
}
// Accept source cells only. Recompute every time, issue, status and relationship on the server.
export function validateTimetableSource(
  value: unknown,
): TimetableSourceSheet[] {
  if (!Array.isArray(value) || value.length !== 2)
    throw new Error('Cần hai sheet TKB LT và TKB TH.');
  let total = 0;
  const sheets: TimetableSourceSheet[] = value.map((sheet, index) => {
    if (!object(sheet)) throw new Error('Sheet không hợp lệ.');
    exact(sheet, ['name', 'rows']);
    const name = index === 0 ? 'TKB LT' : 'TKB TH';
    if (
      sheet.name !== name ||
      !Array.isArray(sheet.rows) ||
      sheet.rows.length > 5999
    )
      throw new Error(
        'Tên sheet hoặc số dòng không hợp lệ (tối đa 6.000 dòng/sheet).',
      );
    let previous = 0;
    const rows = sheet.rows.map((entry: unknown) => {
      if (!object(entry)) throw new Error('Dòng dữ liệu không hợp lệ.');
      exact(entry, ['row', 'raw']);
      if (
        typeof entry.row !== 'number' ||
        !Number.isInteger(entry.row) ||
        entry.row <= previous ||
        entry.row > 6000 ||
        !object(entry.raw)
      )
        throw new Error('Vị trí dòng không hợp lệ.');
      previous = entry.row;
      const keys = Object.keys(entry.raw).sort();
      if (!keys.length || keys.length > 60)
        throw new Error('Số cột không hợp lệ.');
      if (REQUIRED_HEADERS.some((key) => !Object.hasOwn(entry.raw!, key)))
        throw new Error('Thiếu cột thời khóa biểu bắt buộc.');
      const raw: Record<string, string> = Object.create(null);
      for (const key of keys) {
        const cell = entry.raw[key];
        if (
          key.length > 100 ||
          ['__proto__', 'constructor', 'prototype'].includes(key) ||
          typeof cell !== 'string' ||
          cell.length > 2000 ||
          cell !== cell.trim()
        )
          throw new Error('Giá trị ô hoặc tên cột không hợp lệ.');
        raw[key] = cell;
      }
      if (!raw.MALOP || !raw.MAMH || !raw.TENMH || raw.MALOP.length > 100)
        throw new Error('Thông tin mã lớp, mã môn hoặc tên môn không hợp lệ.');
      total++;
      return { row: entry.row, raw };
    });
    return { name, rows };
  });
  if (!total)
    throw new Error('Không tìm thấy lớp trong hai sheet thời khóa biểu.');
  return sheets;
}
export function validateNormalizedSource(value: unknown) {
  const sheets = validateTimetableSource(value);
  return { sheets, sections: normalizeTimetable(sheets, 45) };
}
