import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CalendarView } from '@/features/calendar/calendar-view';
export const metadata: Metadata = {
  title: 'Quản lý thời khóa biểu UIT',
  description: 'Sắp xếp lớp học và lịch cá nhân với công cụ thời khóa biểu MyUIT.',
  robots: { index: false },
};
export default function Page() {
  return <Suspense fallback={<p>Đang mở lịch…</p>}><CalendarView /></Suspense>;
}
