import { UnprocessableEntityException } from '@nestjs/common';
import { readTimetableWorkbook } from './timetable-workbook';
import { normalizeTimetable } from './timetable-core';
export {
  PERIOD_STARTS,
  parsePeriods,
  sectionOccurrences,
  type TimetableSection,
  type TimetableMeeting,
  type TimetableOccurrence,
} from './timetable-core';

// Compatibility API: the original multipart worker and existing services retain their contracts.
export async function parseTimetable(data: Buffer, periodMinutes: number) {
  try {
    const result = await readTimetableWorkbook(data);
    return periodMinutes === 45
      ? result.sections
      : normalizeTimetable(result.sheets, periodMinutes);
  } catch (error) {
    throw new UnprocessableEntityException(
      error instanceof Error ? error.message : 'Không đọc được tệp.',
    );
  }
}
