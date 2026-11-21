import type { CalendarEvent } from '@/domain/calendar/calendar-event.types.ts';
export const categoryLabels = {
  personal: 'Cá nhân',
  study: 'Tự học',
  meeting: 'Cuộc hẹn',
  class: 'Lớp học nhập tay',
};

export interface Series extends CalendarEvent {
  exceptions: { date: string; cancelled: boolean }[];
}
