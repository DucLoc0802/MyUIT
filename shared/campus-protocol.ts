/** Versioned boundary between the two isolated React applications. No student data. */
export type CampusMessage =
  | { version: 1; type: 'OPEN_CAMPUS_SERVICES' }
  | { version: 1; type: 'GIS_RESOURCE_ERROR' }
  | { version: 1; type: 'CAMPUS_SERVICES_STATE'; open: boolean }
  | { version: 1; type: 'GIS_READY' }
  | { version: 1; type: 'FOCUS_LOCATION'; requestId: string; roomCode: string }
  | {
      version: 1;
      type: 'SHOW_ROUTE';
      requestId: string;
      fromRoom: string;
      toRoom: string;
    }
  | {
      version: 1;
      type: 'ROUTE_RESULT';
      requestId: string;
      status:
        | 'ready'
        | 'same-location'
        | 'missing-gates'
        | 'unreachable'
        | 'unknown-location';
    }
  | { version: 1; type: 'SET_THEME'; theme: 'light' | 'dark' | 'system' }
  | { version: 1; type: 'SET_REDUCED_MOTION'; reduced: boolean }
  | {
      version: 1;
      type: 'RESTORE_VIEW';
      path: string;
      orbit?: string;
      target?: string;
      fov?: string;
    }
  | {
      version: 1;
      type: 'LOCATION_CHANGED';
      locationId: string;
      roomCode?: string;
      path: string;
    }
  | {
      version: 1;
      type: 'VIEW_CHANGED';
      path: string;
      orbit: string;
      target: string;
      fov: string;
    }
  | { version: 1; type: 'GIS_ERROR'; requestId?: string; message: string };

const text = (value: unknown, limit: number) =>
  typeof value === 'string' && value.length > 0 && value.length <= limit;
export const normalizeRoomCode = (value: string) =>
  value
    .trim()
    .normalize('NFKC')
    .toUpperCase()
    .replace(/\s*\.\s*/g, '.');
export function campusHref(room: string) {
  return `/campus-map?room=${encodeURIComponent(normalizeRoomCode(room))}`;
}
export function campusRouteHref(from: string, to: string) {
  return `${campusHref(to)}&from=${encodeURIComponent(normalizeRoomCode(from))}`;
}
export function requestedRoom(search: string) {
  const value = new URLSearchParams(search).get('room');
  return value?.trim() ? value.trim().slice(0, 120) : null;
}
export const isGisPath = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\/(?:hotspot\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)?|scene\/[A-Za-z0-9_-]+|uit|imap|schedule|transport)?$/.test(
    value,
  );
export function isCampusMessage(value: unknown): value is CampusMessage {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const m = value as Record<string, unknown>;
  if (m.version !== 1) return false;
  switch (m.type) {
    case 'GIS_READY':
    case 'OPEN_CAMPUS_SERVICES':
    case 'GIS_RESOURCE_ERROR':
      return true;
    case 'CAMPUS_SERVICES_STATE':
      return typeof m.open === 'boolean';
    case 'FOCUS_LOCATION':
      return text(m.requestId, 100) && text(m.roomCode, 120);
    case 'SHOW_ROUTE':
      return (
        text(m.requestId, 100) && text(m.fromRoom, 120) && text(m.toRoom, 120)
      );
    case 'ROUTE_RESULT':
      return (
        text(m.requestId, 100) &&
        typeof m.status === 'string' &&
        [
          'ready',
          'same-location',
          'missing-gates',
          'unreachable',
          'unknown-location',
        ].includes(m.status)
      );
    case 'SET_THEME':
      return (
        typeof m.theme === 'string' &&
        ['light', 'dark', 'system'].includes(m.theme)
      );
    case 'SET_REDUCED_MOTION':
      return typeof m.reduced === 'boolean';
    case 'LOCATION_CHANGED':
      return (
        text(m.locationId, 120) &&
        isGisPath(m.path) &&
        (m.roomCode === undefined || text(m.roomCode, 120))
      );
    case 'RESTORE_VIEW':
      return (
        isGisPath(m.path) &&
        ['orbit', 'target', 'fov'].every(
          (k) => m[k] === undefined || text(m[k], 150),
        )
      );
    case 'VIEW_CHANGED':
      return (
        isGisPath(m.path) &&
        ['orbit', 'target', 'fov'].every((k) => text(m[k], 150))
      );
    case 'GIS_ERROR':
      return (
        text(m.message, 500) &&
        (m.requestId === undefined || text(m.requestId, 100))
      );
    default:
      return false;
  }
}
