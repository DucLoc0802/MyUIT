export {
  campusHref,
  requestedRoom,
  normalizeRoomCode,
  isCampusMessage,
  isGisPath,
} from '../../../../shared/campus-protocol.ts';
export type { CampusMessage } from '../../../../shared/campus-protocol.ts';

export const navigation = [
  {
    href: '/campus-day',
    label: 'Ngày ở campus',
    short: 'Campus hôm nay',
    icon: 'day',
    group: 'Campus của tôi',
  },
  {
    href: '/campus-services',
    label: 'Dịch vụ sinh viên',
    short: 'Dịch vụ',
    icon: 'services',
    group: 'Campus của tôi',
  },
  { href: '/dashboard', label: 'Tổng quan', icon: 'dashboard', group: 'Chung' },
  {
    href: '/',
    label: 'Bản đồ UIT',
    short: 'Bản đồ',
    icon: 'map',
    group: 'Học tập tại UIT',
  },
  {
    href: '/calendar',
    label: 'Lịch của tôi',
    short: 'Lịch học',
    icon: 'calendar',
    group: 'Học tập tại UIT',
  },
  {
    href: '/registration-plans',
    label: 'Đăng ký học phần',
    short: 'ĐKHP',
    icon: 'registration',
    group: 'Học tập tại UIT',
  },
  {
    href: '/academic',
    label: 'Kế hoạch học tập',
    short: 'Kế hoạch',
    icon: 'academic',
    group: 'Học tập tại UIT',
  },
  {
    href: '/courses',
    label: 'Tra cứu môn học',
    short: 'Tra cứu',
    icon: 'courses',
    group: 'Học tập tại UIT',
  },
  {
    href: '/goals',
    label: 'Mục tiêu học tập',
    short: 'Mục tiêu',
    icon: 'goals',
    group: 'Tự học & Phát triển',
  },
  {
    href: '/study-resources',
    label: 'Tài liệu học tập',
    icon: 'resources',
    group: 'Tự học & Phát triển',
  },
  { href: '/settings', label: 'Cài đặt', icon: 'settings', group: 'Ứng dụng' },
] as const;
export const dockRoutes = [
  '/',
  '/calendar',
  '/registration-plans',
  '/courses',
  '/academic',
  '/goals',
] as const;
export const isCampusRoute = (path: string) =>
  path === '/' || path === '/campus-map';
