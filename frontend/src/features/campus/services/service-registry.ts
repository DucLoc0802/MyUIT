import type { CampusRoom } from '../campus-locations.ts';

export type ServiceCategory = 'student' | 'academic' | 'finance' | 'health';
export interface CampusService {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  aliases: string[];
  verificationStatus: 'verified' | 'ambiguous' | 'unverified';
  sourceDescription: string;
  locations: {
    roomId: number;
    roomCode: string;
    building: string;
    floor: number;
  }[];
}
export const serviceCategories: Record<ServiceCategory, string> = {
  student: 'Sinh viên',
  academic: 'Đào tạo',
  finance: 'Tài chính',
  health: 'Sức khỏe',
};
/** Verified against assets/campus/rooms.json; no live office/availability claim. */
export const campusServices: CampusService[] = [
  {
    id: 'student-affairs',
    name: 'Công tác sinh viên',
    category: 'student',
    aliases: ['ctsv', 'phòng công tác sinh viên'],
    description: 'Tìm vị trí Phòng Công tác sinh viên.',
    verificationStatus: 'verified',
    sourceDescription: 'Phòng Công tác sinh viên',
    locations: [{ roomId: 34, roomCode: 'A101', building: 'A', floor: 1 }],
  },
  {
    id: 'undergraduate-training',
    name: 'Đào tạo đại học',
    category: 'academic',
    aliases: ['pdt', 'phòng đào tạo', 'đào tạo chính quy'],
    description: 'Phòng Đào tạo Đại học chính quy theo dữ liệu iMap.',
    verificationStatus: 'verified',
    sourceDescription: 'Phòng Đào tạo Đại học chính quy',
    locations: [{ roomId: 43, roomCode: 'A102', building: 'A', floor: 1 }],
  },
  {
    id: 'finance',
    name: 'Kế hoạch – Tài chính',
    category: 'finance',
    aliases: ['học phí', 'tài vụ', 'phòng tài chính', 'khtc'],
    description:
      'Dữ liệu ghi nhận hai phòng cùng tên; chưa xác định nơi tiếp nhận học phí.',
    verificationStatus: 'ambiguous',
    sourceDescription: 'Phòng Kế hoạch - Tài chính',
    locations: [
      { roomId: 54, roomCode: 'A111', building: 'A', floor: 1 },
      { roomId: 23, roomCode: 'A113', building: 'A', floor: 1 },
    ],
  },
  {
    id: 'health',
    name: 'Y tế',
    category: 'health',
    aliases: ['phòng y tế', 'trạm y tế', 'sức khỏe'],
    description: 'Tìm vị trí Phòng Y tế trong campus.',
    verificationStatus: 'verified',
    sourceDescription: 'Phòng Y tế',
    locations: [{ roomId: 36, roomCode: 'A103', building: 'A', floor: 1 }],
  },
];
const normalized = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLocaleLowerCase('vi')
    .trim();
export function searchCampusServices(query: string, category = '') {
  const words = normalized(query).split(/\s+/).filter(Boolean);
  return campusServices.filter(
    (s) =>
      (!category || s.category === category) &&
      words.every((word) =>
        normalized(
          [s.name, ...s.aliases, ...s.locations.map((l) => l.roomCode)].join(
            ' ',
          ),
        ).includes(word),
      ),
  );
}
export function verifiedServiceRooms(
  service: CampusService,
  rooms: CampusRoom[],
) {
  if (service.verificationStatus === 'unverified') return [];
  return service.locations.flatMap((ref) => {
    const matches = rooms.filter(
      (r) =>
        String(r.id) === String(ref.roomId) &&
        r.name === ref.roomCode &&
        r.belongsTo === ref.building &&
        r.floor === ref.floor &&
        r.description === service.sourceDescription,
    );
    return matches.length === 1 ? matches : [];
  });
}
