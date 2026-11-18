export const SEASONAL_KEY = 'myuit:seasonal:v1';
export const SEASONAL_TIMEZONE = 'Asia/Ho_Chi_Minh';
export type SeasonalMode = 'auto' | 'on' | 'off';
export interface SeasonalPreferences {
  version: 1;
  mode: SeasonalMode;
  snowfall: boolean;
  mascot: boolean;
}
export const DEFAULT_SEASONAL: SeasonalPreferences = {
  version: 1,
  mode: 'auto',
  snowfall: true,
  mascot: true,
};
export function parseSeasonalPreferences(
  raw: string | null,
): SeasonalPreferences {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (
      value &&
      typeof value === 'object' &&
      'version' in value &&
      value.version === 1
    ) {
      const v = value as Record<string, unknown>;
      return {
        version: 1,
        mode: v.mode === 'on' || v.mode === 'off' ? v.mode : 'auto',
        snowfall: typeof v.snowfall === 'boolean' ? v.snowfall : true,
        mascot: typeof v.mascot === 'boolean' ? v.mascot : true,
      };
    }
  } catch {
    /* Corrupt decoration preferences must never block the app. */
  }
  return { ...DEFAULT_SEASONAL };
}
export function vietnamSeasonDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SEASONAL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
export function christmasActive(mode: SeasonalMode, date: string): boolean {
  return mode === 'on' || (mode === 'auto' && CHRISTMAS_WINDOW.test(date));
}
// Inclusive annual window: November 15 through January 10, across the year boundary.
const CHRISTMAS_WINDOW =
  /^\d{4}-(?:11-(?:1[5-9]|2\d|30)|12-(?:0[1-9]|[12]\d|3[01])|01-(?:0[1-9]|10))$/;
// Only visual attributes are written. No academic timezone or persisted data changes.
export function applySeasonalPreferences(
  preferences: SeasonalPreferences,
  date: string,
  root: Pick<HTMLElement, 'dataset'>,
) {
  root.dataset.seasonMode = preferences.mode;
  root.dataset.seasonSnow = String(preferences.snowfall);
  root.dataset.seasonMascot = String(preferences.mascot);
  if (christmasActive(preferences.mode, date))
    root.dataset.season = 'christmas';
  else delete root.dataset.season;
}
// Keep bootstrap small and synchronized with the pure resolver (unit-tested).
export const seasonalBootstrap = `(()=>{let p={version:1,mode:'auto',snowfall:true,mascot:true};try{const v=JSON.parse(localStorage.getItem('${SEASONAL_KEY}')||'null');if(v&&v.version===1)p={version:1,mode:v.mode==='on'||v.mode==='off'?v.mode:'auto',snowfall:typeof v.snowfall==='boolean'?v.snowfall:true,mascot:typeof v.mascot==='boolean'?v.mascot:true}}catch{}const r=document.documentElement;r.dataset.seasonMode=p.mode;r.dataset.seasonSnow=String(p.snowfall);r.dataset.seasonMascot=String(p.mascot);const d=new Intl.DateTimeFormat('en-CA',{timeZone:'${SEASONAL_TIMEZONE}',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(p.mode==='on'||p.mode==='auto'&&/${CHRISTMAS_WINDOW.source}/.test(d))r.dataset.season='christmas';else delete r.dataset.season})()`;
