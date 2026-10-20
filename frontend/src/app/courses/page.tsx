import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CourseCatalog } from '@/components/course-catalog';

export const metadata: Metadata = { title: 'Tra cứu môn học' };

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Đang tải danh mục môn học…</p>}>
      <CourseCatalog />
    </Suspense>
  );
}
