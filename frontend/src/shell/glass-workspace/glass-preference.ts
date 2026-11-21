const key = 'myuit.glass-workspace.v1';
const event = 'myuit:glass-workspace';
let fallback = true;
let storageFailed = false;
export function glassEnabled() {
  if (storageFailed) return fallback;
  try {
    return localStorage.getItem(key) !== 'off';
  } catch {
    return fallback;
  }
}
export function setGlassEnabled(enabled: boolean) {
  fallback = enabled;
  try {
    localStorage.setItem(key, enabled ? 'on' : 'off');
    storageFailed = false;
  } catch {
    storageFailed = true;
  }
  window.dispatchEvent(new CustomEvent(event, { detail: enabled }));
}
export function subscribeGlass(callback: () => void) {
  window.addEventListener(event, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener('storage', callback);
  };
}
