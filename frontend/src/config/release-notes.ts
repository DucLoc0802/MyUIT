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
        text: 'Không gian Noel nhẹ nhàng, hài hòa với giao diện sáng và tối.',
      },
      {
        id: 'control',
        category: 'feature',
        icon: 'settings',
        text: 'Tự chọn chế độ Noel, tuyết rơi và người tuyết trong Cài đặt.',
      },
      {
        id: 'notes',
        category: 'feature',
        icon: 'gift',
        text: 'Xem lại cập nhật ngay trong ứng dụng; ẩn thông báo theo từng phiên bản.',
      },
      {
        id: 'local',
        category: 'improvement',
        icon: 'calendar',
        text: 'Tiếp tục dùng lịch học, ICS và phương án đăng ký với dữ liệu trên thiết bị.',
      },
    ],
  },
];
export const CURRENT_RELEASE = RELEASE_NOTES[0]!;
