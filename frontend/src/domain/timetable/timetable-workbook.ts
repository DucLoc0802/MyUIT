// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
// Workbook adapter used only by parsing workers; preserves ExcelJS cell semantics.
import ExcelJS, { type CellValue } from 'exceljs';
const { Workbook } = ExcelJS;
import {
  REQUIRED_HEADERS,
  normalizeTimetable,
  type TimetableSourceSheet,
} from './timetable-core.ts';
import { validateWorkbookArchive } from './workbook-limits.ts';
function text(value: CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    if ('richText' in value)
      return value.richText
        .map((t) => t.text)
        .join('')
        .trim();
    // Never evaluate formulas or accept their cached results as source data.
    return '[UNSUPPORTED_CELL]';
  }
  return String(value).trim();
}
export async function readTimetableWorkbook(
  data: Uint8Array,
  optimized = true,
) {
  validateWorkbookArchive(data);
  const started = performance.now();
  const workbook = new Workbook();
  try {
    await workbook.xlsx.load(
      data.buffer.slice(
        data.byteOffset,
        data.byteOffset + data.byteLength,
      ) as ArrayBuffer,
      optimized
        ? {
            ignoreNodes: [
              'drawing',
              'picture',
              'extLst',
              'conditionalFormatting',
              'dataValidations',
              'pageMargins',
              'pageSetup',
              'headerFooter',
              'printOptions',
              'sheetProtection',
            ],
          }
        : {},
    );
  } catch {
    throw new Error(
      'Không đọc được Excel .xlsx. Tệp có thể hỏng hoặc được bảo vệ.',
    );
  }
  const loaded = performance.now();
  const sheets: TimetableSourceSheet[] = [];
  for (const name of ['TKB LT', 'TKB TH'] as const) {
    const sheet = workbook.getWorksheet(name);
    if (!sheet || sheet.rowCount > 6000 || sheet.columnCount > 60)
      throw new Error(
        'Cần sheet TKB LT và TKB TH đúng mẫu UIT; tối đa 6.000 dòng/sheet.',
      );
    let headerRow = 0;
    const columns: Record<string, number> = Object.create(null);
    for (let n = 1; n <= Math.min(30, sheet.rowCount); n++) {
      const row = sheet.getRow(n);
      if (
        !Array.from({ length: Math.min(60, sheet.columnCount) }, (_, i) =>
          text(row.getCell(i + 1).value),
        ).includes('MALOP')
      )
        continue;
      headerRow = n;
      row.eachCell((cell, col) => {
        const key = text(cell.value);
        if (['__proto__', 'prototype', 'constructor'].includes(key))
          throw new Error('Tên cột không được hỗ trợ.');
        columns[key] = col;
      });
      break;
    }
    if (!headerRow || REQUIRED_HEADERS.some((h) => !columns[h]))
      throw new Error(`Sheet ${name} thiếu tiêu đề cột theo mẫu UIT.`);
    const rows: TimetableSourceSheet['rows'] = [];
    for (let n = headerRow + 1; n <= sheet.rowCount; n++) {
      const row = sheet.getRow(n);
      const raw: Record<string, string> = Object.create(null);
      for (const [key, col] of Object.entries(columns))
        raw[key] = text(row.getCell(col).value);
      if (raw.MALOP) rows.push({ row: n, raw });
    }
    sheets.push({ name, rows });
  }
  const sections = normalizeTimetable(sheets, 45);
  return {
    sheets,
    sections,
    timings: {
      workbookMs: loaded - started,
      normalizationMs: performance.now() - loaded,
    },
  };
}
