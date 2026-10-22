// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
// Shared browser/server academic rules. No NestJS, database or Excel runtime.
import { DateTime } from 'luxon';

export const PERIOD_STARTS = [
  '07:30',
  '08:15',
  '09:00',
  '09:55',
  '10:40',
  '13:00',
  '13:45',
  '14:30',
  '15:25',
  '16:10',
  '16:55',
];
export interface TimetableMeeting {
  weekday: number;
  periods: number[];
  start: string;
  end: string;
  location: string;
}
export interface TimetableSection {
  code: string;
  courseCode: string;
  name: string;
  format: string;
  theoryCode: string;
  lecturer: string;
  credits: string;
  semester: string;
  academicYear: string;
  startDate: string;
  endDate: string;
  weekInterval: number;
  scheduleStatus:
    'fixed' | 'lecturer_arranged' | 'unscheduled' | 'needs_review';
  meetings: TimetableMeeting[];
  issues: string[];
  sheet: string;
  row: number;
  raw: Record<string, string>;
}
export interface TimetableOccurrence {
  code: string;
  date: string;
  start: string;
  end: string;
  location: string;
  meetingIndex: number;
}
export function parsePeriods(value: string): number[] {
  if (!/^\d+$/.test(value)) throw new Error('Ký hiệu tiết chưa được hỗ trợ.');
  if (/^(?:1[2-4]){2,}$/.test(value))
    throw new Error('Có tiết 12–14 chưa được cung cấp giờ học.');
  const periods = [...value].map((p) => (p === '0' ? 10 : Number(p)));
  if (periods.some((p, i) => i > 0 && p !== periods[i - 1]! + 1))
    throw new Error('Chuỗi tiết không liên tiếp hoặc chưa rõ cách mã hóa.');
  return periods;
}
function dateValue(value: string): string {
  const date = DateTime.fromISO(value, { zone: 'UTC' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !date.isValid)
    throw new Error('Ngày bắt đầu/kết thúc thiếu hoặc không hợp lệ.');
  return value;
}
export interface TimetableSourceSheet {
  name: 'TKB LT' | 'TKB TH';
  rows: { row: number; raw: Record<string, string> }[];
}
export const REQUIRED_HEADERS = [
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
];
export function normalizeTimetable(
  sheets: TimetableSourceSheet[],
  periodMinutes = 45,
): TimetableSection[] {
  if (
    !Number.isInteger(periodMinutes) ||
    periodMinutes < 1 ||
    periodMinutes > 45
  )
    throw new Error('Độ dài tiết phải từ 1 đến 45 phút.');
  const sections: TimetableSection[] = [];
  const codes = new Set<string>();
  for (const sheet of sheets) {
    const name = sheet.name;
    for (const { row: n, raw } of sheet.rows) {
      if (!raw.MALOP) continue;
      if (
        Object.values(raw).some((v) => v.length > 2000) ||
        raw.MALOP.length > 100 ||
        !raw.MAMH ||
        !raw.TENMH
      )
        throw new Error(
          `Sheet ${name}, dòng ${n}: thông tin lớp thiếu hoặc quá dài.`,
        );
      if (codes.has(raw.MALOP))
        throw new Error(
          `Mã lớp trùng ${raw.MALOP}; cần kiểm tra tệp trước khi nhập.`,
        );
      codes.add(raw.MALOP);
      const section: TimetableSection = {
        code: raw.MALOP,
        courseCode: raw.MAMH,
        name: raw.TENMH,
        format: raw.HTGD ?? '',
        theoryCode: raw['MA LOP LT'] ?? '',
        lecturer: raw.TENGV ?? '',
        credits: raw.SOTC ?? '',
        semester: raw.HOCKY ?? '',
        academicYear: raw.NAMHOC ?? '',
        startDate: raw.NBD ?? '',
        endDate: raw.NKT ?? '',
        weekInterval: Number(raw.CACHTUAN),
        meetings: [],
        issues: [],
        sheet: name,
        row: n,
        raw,
        scheduleStatus:
          raw.HTGD === 'HT2' ? 'lecturer_arranged' : 'unscheduled',
      };
      if (section.scheduleStatus === 'lecturer_arranged') {
        if (raw.THU || raw.TIET)
          section.issues.push(
            'HT2 có thông tin tiết/thứ trong tệp; không tự tạo lịch cố định.',
          );
      } else if (raw.THU || raw.TIET || raw.HTGD === 'HT1') {
        try {
          dateValue(section.startDate);
          dateValue(section.endDate);
          const duration = DateTime.fromISO(section.endDate).diff(
            DateTime.fromISO(section.startDate),
            'days',
          ).days;
          if (duration < 0 || duration > 365)
            throw new Error('Khoảng ngày học không hợp lệ hoặc vượt một năm.');
          if (![1, 2].includes(section.weekInterval))
            throw new Error(
              'CACHTUAN chỉ hỗ trợ 1 hoặc 2 sau khi xác nhận quy ước.',
            );
          const days = (raw.THU ?? '').split(',').map((s) => s.trim());
          const periods = (raw.TIET ?? '').split(',').map((s) => s.trim());
          const rooms = (raw.PHONGHOC ?? '').split(',').map((s) => s.trim());
          if (days.length > 14)
            throw new Error(
              'Mỗi lớp hỗ trợ tối đa 14 mẫu buổi học; cần kiểm tra dòng này.',
            );
          if (
            days.length !== periods.length ||
            (rooms.length !== 1 && rooms.length !== days.length)
          )
            throw new Error('Không ghép được thứ, tiết và phòng theo vị trí.');
          section.meetings = days.map((day, i) => {
            if (!/^[2-8]$/.test(day))
              throw new Error('Thứ học không hợp lệ (2–8).');
            const parsed = parsePeriods(periods[i]!);
            const first = parsed[0]!;
            const last = parsed.at(-1)!;
            if (first <= 5 && last >= 6)
              throw new Error('Chuỗi tiết đi qua giờ nghỉ trưa; cần kiểm tra.');
            const start = PERIOD_STARTS[first - 1]!;
            const end = DateTime.fromFormat(PERIOD_STARTS[last - 1]!, 'HH:mm', {
              zone: 'UTC',
            })
              .plus({ minutes: periodMinutes })
              .toFormat('HH:mm');
            return {
              weekday: Number(day) - 1,
              periods: parsed,
              start,
              end,
              location: rooms.length === 1 ? rooms[0]! : rooms[i]!,
            };
          });
          section.scheduleStatus = 'fixed';
        } catch (error) {
          section.meetings = [];
          section.scheduleStatus = 'needs_review';
          section.issues.push(
            error instanceof Error ? error.message : 'Chưa đọc được lịch.',
          );
        }
      }
      sections.push(section);
    }
  }
  if (!sections.length)
    throw new Error('Không tìm thấy lớp trong hai sheet thời khóa biểu.');
  return sections;
}
export function sectionOccurrences(
  section: Pick<
    TimetableSection,
    | 'scheduleStatus'
    | 'startDate'
    | 'endDate'
    | 'weekInterval'
    | 'meetings'
    | 'code'
  >,
): TimetableOccurrence[] {
  if (section.scheduleStatus !== 'fixed') return [];
  const result: TimetableOccurrence[] = [];
  const first = DateTime.fromISO(section.startDate, { zone: 'UTC' });
  const weekAnchor = first.startOf('week');
  for (
    let day = first;
    day.toISODate()! <= section.endDate;
    day = day.plus({ days: 1 })
  ) {
    const week = Math.floor(day.diff(weekAnchor, 'days').days / 7);
    if (week % section.weekInterval !== 0) continue;
    section.meetings.forEach((meeting, meetingIndex) => {
      if (meeting.weekday === day.weekday)
        result.push({
          code: section.code,
          date: day.toISODate()!,
          start: meeting.start,
          end: meeting.end,
          location: meeting.location,
          meetingIndex,
        });
    });
  }
  return result;
}
