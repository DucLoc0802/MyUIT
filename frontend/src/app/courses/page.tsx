import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CourseCatalog } from '@/features/course-catalog/course-catalog';

export const metadata: Metadata = {
  title: 'Tra cứu môn học và tín chỉ UIT',
  description: 'Tra cứu thông tin môn học, mã môn, tín chỉ, mô tả và chương trình đào tạo trong MyUIT.',
};

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Đang tải danh mục môn học…</p>}>
      <CourseCatalog />
    </Suspense>
  );
}
