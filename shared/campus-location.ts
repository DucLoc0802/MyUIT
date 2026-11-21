import { normalizeRoomCode } from './campus-protocol.ts';
/** Aliases checked against the supplied dataset: room 16 / hotspot EA. */
export function resolveCampusLocation<
  Room extends {
    id: string | number;
    name: string;
    belongsTo: string;
    floor?: number;
  },
>(code: string, rooms: Room[]) {
  const normalized = normalizeRoomCode(code);
  const name =
    normalized === 'HTA'
      ? 'HỘI TRƯỜNG A'
      : normalized === 'SANBONGRO'
        ? 'SÂN BÓNG RỔ'
        : normalized;
  const matches = rooms.filter((r) => normalizeRoomCode(r.name) === name);
  if (matches.length !== 1) return null;
  const room = matches[0]!;
  return {
    room,
    path: `/hotspot/${encodeURIComponent(room.belongsTo)}${room.floor === undefined ? '' : '/' + encodeURIComponent(room.id)}`,
  };
}
