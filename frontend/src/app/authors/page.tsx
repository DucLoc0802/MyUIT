import type { Metadata } from 'next';
import { AuthorIntroduction } from '@/shell/navigation/author-introduction';

export const metadata: Metadata = { title: 'Giới thiệu tác giả' };

export default function Page() {
  return <AuthorIntroduction standalone />;
}
