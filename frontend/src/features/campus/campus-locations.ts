import { resolveCampusLocation } from '../../../../shared/campus-location.ts';

export interface CampusRoom {
  id: string | number;
  name: string;
  belongsTo: string;
  floor?: number;
  description?: string;
  gates?: string[];
}

let cached: Promise<CampusRoom[]> | undefined;
export function parseCampusRooms(rooms: unknown): CampusRoom[] {
  if (
    !Array.isArray(rooms) ||
    rooms.some(
      (r) =>
        !r ||
        typeof r !== 'object' ||
        !['number', 'string'].includes(typeof r.id) ||
        typeof r.name !== 'string' ||
        typeof r.belongsTo !== 'string' ||
        (r.floor !== undefined && r.floor !== '' && !Number.isInteger(r.floor)),
    )
  )
    throw new Error('Dữ liệu phòng không hợp lệ. Hãy tải lại ứng dụng.');
  // Two supplied parking-place records use an empty string for an unknown floor.
  return rooms.map((r) => ({
    ...r,
    floor: r.floor === '' ? undefined : r.floor,
  })) as CampusRoom[];
}
/** One lazy, shared read of the same versioned source used by the iframe. */
export function loadCampusRooms(): Promise<CampusRoom[]> {
  cached ??= (async () => {
    const manifest = await fetch('/gis/dataset.json');
    if (!manifest.ok)
      throw new Error('Chưa tải được danh mục địa điểm. Hãy thử lại.');
    const data = (await manifest.json()) as { version?: unknown };
    if (
      typeof data.version !== 'string' ||
      !/^[a-f0-9]{16}$/.test(data.version)
    )
      throw new Error('Danh mục bản đồ không hợp lệ. Hãy tải lại ứng dụng.');
    const response = await fetch(`/gis/data/${data.version}/rooms.json`);
    if (!response.ok)
      throw new Error('Chưa tải được danh mục phòng. Hãy thử lại.');
    const rooms: unknown = await response.json();
    return parseCampusRooms(rooms);
  })().catch((error) => {
    cached = undefined;
    throw error;
  });
  return cached;
}

export function campusRoom(code: string, rooms: CampusRoom[]) {
  return resolveCampusLocation(code, rooms)?.room ?? null;
}
