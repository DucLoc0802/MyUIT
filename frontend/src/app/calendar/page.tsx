import type { Metadata } from 'next';
import { CalendarView } from '@/components/calendar-view';
export const metadata: Metadata = {
  title: 'Quản lý thời khóa biểu UIT',
  description: 'Sắp xếp lớp học và lịch cá nhân với công cụ thời khóa biểu MyUIT.',
  robots: { index: false },
};
export default function Page() {
  return <CalendarView />;
}
