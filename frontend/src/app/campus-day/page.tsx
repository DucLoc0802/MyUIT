import { Suspense } from 'react';
import { CampusDay } from '@/features/campus/campus-day';
export default function Page() {
  return (
    <Suspense fallback={<p>Đang đọc lịch…</p>}>
      <CampusDay />
    </Suspense>
  );
}
