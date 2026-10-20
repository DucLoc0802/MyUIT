import type { Metadata } from 'next';
import { CalendarView } from '@/components/calendar-view';
export const metadata: Metadata = { title: 'Lịch của tôi' };
export default function Page() {
  return <CalendarView />;
}
