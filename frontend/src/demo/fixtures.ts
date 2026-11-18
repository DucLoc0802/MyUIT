import { type Goal, shiftDate } from '@/lib/goals';
import type { CalendarMetadata } from '../lib/calendar-model';
import type { ImportedClass } from '../lib/personal-timetable';
// Synthetic personal data, relative to the user's local date. Never official UIT data.
export function createDemoGoals(today: string): Goal[] {
  return [
    {
      id: 'demo-java',
      title: 'Chinh phục Java & Spring Boot',
      description:
        'Xây nền tảng Java vững chắc, thực hành REST API và tự xây dựng một dự án backend của riêng mình.',
      startDate: shiftDate(today, -24),
      endDate: shiftDate(today, 65),
      status: 'active',
      reminder: true,
      color: 'blue',
      entries: [
        -23, -22, -20, -17, -16, -15, -12, -11, -10, -9, -7, -6, -5, -4, -3, -2,
        -1,
      ].map((offset, i) => ({
        date: shiftDate(today, offset),
        checkedIn: true,
        note:
          i === 16
            ? 'Thực hành dependency injection và phân biệt constructor injection với field injection. Tiếp theo: tự viết một REST controller.'
            : i === 15
              ? 'Ôn lại Java Collections. Viết thử ví dụ với List, Set và Map.'
              : '',
        rating: i === 16 ? 8 : null,
      })),
    },
    {
      id: 'demo-english',
      title: 'Tiếng Anh mỗi ngày',
      description:
        'Dành thời gian đọc, nghe và ghi lại những từ mới. Chậm một chút cũng được, miễn là đều đặn.',
      startDate: shiftDate(today, -14),
      endDate: shiftDate(today, 45),
      status: 'active',
      reminder: true,
      color: 'violet',
      entries: [-13, -12, -10, -9, -7, -5, -4, -3, -2, -1, 0].map((offset) => ({
        date: shiftDate(today, offset),
        checkedIn: true,
        note:
          offset === 0
            ? 'Nghe một đoạn podcast và ghi lại 5 cách diễn đạt mới.'
            : '',
        rating: offset === 0 ? 7 : null,
      })),
    },
    {
      id: 'demo-reading',
      title: 'Đọc sách về tư duy lập trình',
      description:
        'Đọc và ghi chú những ý tưởng có thể áp dụng vào cách giải quyết vấn đề.',
      startDate: shiftDate(today, -7),
      endDate: shiftDate(today, 30),
      status: 'active',
      reminder: false,
      color: 'amber',
      entries: [-6, -5, -3, -1].map((offset) => ({
        date: shiftDate(today, offset),
        checkedIn: true,
        note: '',
        rating: null,
      })),
    },
  ];
}
export interface DemoEvent extends CalendarMetadata {
  importedClass?: ImportedClass;
  id: string;
  title: string;
  date: string;
  start: string;
  end: string;
  location: string;
  category: 'personal' | 'study' | 'meeting' | 'class';
  description?: string;
  seriesId?: string;
  occurrenceDate?: string;
  weekdays?: number[];
  recurrenceEnd?: string | null;
  timezone?: string;
  editOccurrence?: boolean;
  startsAt?: string;
  endsAt?: string;
  modified?: boolean;
}
export function createDemoEvents(today: string): DemoEvent[] {
  return [
    {
      id: 'event-1',
      title: 'Tự học tại thư viện',
      date: today,
      start: '08:00',
      end: '09:30',
      location: 'Thư viện',
      category: 'study',
    },
    {
      id: 'event-2',
      title: 'Trao đổi dự án cá nhân',
      date: today,
      start: '14:00',
      end: '15:00',
      location: 'Trực tuyến',
      category: 'meeting',
    },
    {
      id: 'event-3',
      title: 'Chạy bộ cuối ngày',
      date: today,
      start: '17:30',
      end: '18:00',
      location: 'Công viên',
      category: 'personal',
    },
    {
      id: 'event-4',
      title: 'Đọc sách ở quán cà phê',
      date: shiftDate(today, 2),
      start: '09:00',
      end: '10:00',
      location: 'Quán quen',
      category: 'personal',
    },
  ];
}
