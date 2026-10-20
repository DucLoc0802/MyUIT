export type Appearance = 'light' | 'dark' | 'system';
export const APPEARANCE_KEY = 'myuit:appearance';
const changeEvent = 'myuit:appearance-change';
export function parseAppearance(value: string | null | undefined): Appearance {
  return value === 'light' || value === 'dark' ? value : 'system';
}
export function resolveAppearance(value: Appearance, systemDark: boolean) {
  return value === 'system' ? (systemDark ? 'dark' : 'light') : value;
}
// Runs synchronously in <head>, before body paint. No account/API data is read.
export const appearanceBootstrap = `(()=>{let p='system';try{const v=localStorage.getItem('${APPEARANCE_KEY}');if(v==='light'||v==='dark')p=v}catch{}const r=document.documentElement;r.dataset.appearance=p;r.dataset.theme=p==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p})()`;
export function appearanceSnapshot(): Appearance {
  return parseAppearance(document.documentElement.dataset.appearance);
}
export function appearanceServerSnapshot(): Appearance {
  return 'system';
}
function applyAppearance(value: Appearance) {
  const root = document.documentElement;
  root.dataset.appearance = value;
  root.dataset.theme = resolveAppearance(
    value,
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
}
export function setAppearance(value: Appearance) {
  applyAppearance(value);
  try {
    localStorage.setItem(APPEARANCE_KEY, value);
  } catch {
    // Keep the current page usable when storage is blocked or full.
  }
  window.dispatchEvent(new Event(changeEvent));
}
export function subscribeAppearance(listener: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  function systemChanged() {
    applyAppearance(appearanceSnapshot());
    listener();
  }
  function storageChanged(event: StorageEvent) {
    if (event.key === APPEARANCE_KEY || event.key === null) {
      let value = event.newValue;
      if (event.key === null) {
        try {
          value = localStorage.getItem(APPEARANCE_KEY);
        } catch {
          value = null;
        }
      }
      applyAppearance(parseAppearance(value));
      listener();
    }
  }
  // A different tab may write after bootstrap but before this subscription.
  try {
    applyAppearance(parseAppearance(localStorage.getItem(APPEARANCE_KEY)));
  } catch {
    applyAppearance(appearanceSnapshot());
  }
  listener();
  media.addEventListener('change', systemChanged);
  window.addEventListener('storage', storageChanged);
  window.addEventListener(changeEvent, listener);
  return () => {
    media.removeEventListener('change', systemChanged);
    window.removeEventListener('storage', storageChanged);
    window.removeEventListener(changeEvent, listener);
  };
}
