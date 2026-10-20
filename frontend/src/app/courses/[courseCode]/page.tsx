import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CourseDetail } from '@/components/course-catalog';
export const metadata: Metadata = { title: 'Thông tin môn học' };
export default async function Page({
  params,
}: {
  params: Promise<{ courseCode: string }>;
}) {
  const { courseCode } = await params;
  return (
    <Suspense fallback={<p role="status">Đang tải thông tin môn học…</p>}>
      <CourseDetail key={courseCode} code={courseCode} />
    </Suspense>
  );
}
