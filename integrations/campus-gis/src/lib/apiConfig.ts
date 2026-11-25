export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
  `${import.meta.env.BASE_URL}data`;
export const TILE_BASE_URL =
  (import.meta.env.VITE_TILE_BASE_URL as string | undefined)?.trim() || '';
export const SCHEDULE_URL =
  (import.meta.env.VITE_SCHEDULE_URL as string | undefined)?.trim() || '';
export function publicAsset(value: string) {
  return /^(?:https?:|data:|blob:)/.test(value)
    ? value
    : `${import.meta.env.BASE_URL}${value.replace(/^\//, '')}`;
}
