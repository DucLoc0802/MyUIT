import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CourseDetail } from '@/features/course-catalog/course-catalog';

export const metadata: Metadata = {
  title: 'Thông tin môn học',
  description:
    'Xem chi tiết môn học, số tín chỉ, mô tả và kiến thức tiên quyết trong chương trình đào tạo UIT.',
};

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
