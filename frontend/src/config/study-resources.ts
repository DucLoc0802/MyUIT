export interface StudyResource {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly displayUrl: string;
  readonly description: string;
  readonly logo:
    | { readonly kind: 'text'; readonly text: string }
    | {
        readonly kind: 'image';
        readonly src: string;
        readonly width: number;
        readonly height: number;
        readonly fallback: string;
      };
  readonly displayOrder: number;
}

// Curated links; adding a resource requires only another configuration entry.
export const studyResources: readonly StudyResource[] = [
  {
    id: 'svuit',
    name: 'SVUIT',
    url: 'https://svuit.org/',
    displayUrl: 'svuit.org',
    description:
      'Kho tài liệu và tài nguyên học tập được cộng đồng sinh viên UIT chia sẻ.',
    logo: {
      kind: 'image',
      src: '/study-resources/svuit.ico',
      width: 48,
      height: 48,
      fallback: 'SVUIT',
    },
    displayOrder: 1,
  },
  {
    id: 'uit-knowledge',
    name: 'UIT Knowledge',
    url: 'https://www.youtube.com/@UIT_Knowledge',
    displayUrl: '@UIT_Knowledge',
    description:
      'Video chia sẻ kiến thức, bài giảng và nội dung hỗ trợ ôn tập dành cho sinh viên UIT.',
    logo: {
      kind: 'image',
      src: '/study-resources/uit-knowledge.jpg',
      width: 900,
      height: 900,
      fallback: 'UIT Knowledge',
    },
    displayOrder: 2,
  },
  {
    id: 'duong-computing',
    name: 'Duong Computing',
    url: 'https://sites.google.com/view/duongcomputing',
    displayUrl: 'Duong Computing',
    description:
      'Trang chia sẻ kiến thức và tài liệu tham khảo về máy tính, lập trình và công nghệ.',
    logo: { kind: 'text', text: 'Duong Computing' },
    displayOrder: 3,
  },
  {
    id: 'studocu-uit',
    name: 'Studocu UIT',
    url: 'https://www.studocu.vn/vn/institution/university-of-information-technology/404425',
    displayUrl: 'studocu.vn',
    description:
      'Tổng hợp tài liệu, ghi chú và bài tập theo môn học do cộng đồng người dùng chia sẻ.',
    logo: {
      kind: 'image',
      src: '/study-resources/studocu.svg',
      width: 180,
      height: 180,
      fallback: 'Studocu',
    },
    displayOrder: 4,
  },
  {
    id: 'bhtcnpm',
    name: 'Ban học tập CNPM',
    url: 'https://www.bhtcnpm.com/',
    displayUrl: 'bhtcnpm.com',
    description:
      'Nguồn tài liệu và kiến thức hỗ trợ học tập dành cho sinh viên Công nghệ Phần mềm.',
    logo: {
      kind: 'image',
      src: '/study-resources/bhtcnpm.png',
      width: 2146,
      height: 2146,
      fallback: 'Ban học tập CNPM',
    },
    displayOrder: 5,
  },
];
