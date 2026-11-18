export interface ReleaseNote {
  id: string;
  version: string;
  title: string;
  highlights: readonly {
    id: string;
    text: string;
    category: 'feature' | 'improvement' | 'fix';
    icon: 'winter' | 'settings' | 'gift' | 'calendar';
  }[];
}
// A controlled content release, independent of npm package and PWA build IDs.
// No deployment date is asserted. Add only features present in this bundle.
export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    id: 'winter-2026.1',
    version: '2026.1',
    title: 'Một chút mùa đông, vẫn là MyUIT của bạn',
    highlights: [
      {
        id: 'winter',
        category: 'feature',
        icon: 'winter',
        text: 'Không gian Noel nhẹ nhàng, hiệu ứng tuyết rơi, tuyết phủ.',
      },
      {
        id: 'control',
        category: 'feature',
        icon: 'gift',
        text: 'Có thể thêm lịch thi, deadline, giúp quản lý thời gian hiệu quả.',
      },
      {
        id: 'notes',
        category: 'feature',
        icon: 'calendar',
        text: 'Thêm chức năng so sánh 2 phương án thời khóa biểu trong đăng ký học phần.',
      },
      {
        id: 'local',
        category: 'improvement',
        icon: 'settings',
        text: 'Có thể ghim ứng dụng lên trên điện thoại, sử dụng nhanh, tiện lợi.',
      },
    ],
  },
];
export const CURRENT_RELEASE = RELEASE_NOTES[0]!;
