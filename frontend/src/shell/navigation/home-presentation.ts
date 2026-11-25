export type HomePresentation = 'map' | 'overview';

const key = 'myuit.home-presentation.v1';
const event = 'myuit:home-presentation';
let session: HomePresentation | undefined;

export function getHomePresentation(): HomePresentation {
  try {
    return (
      session ?? (localStorage.getItem(key) === 'overview' ? 'overview' : 'map')
    );
  } catch {
    return session ?? 'map';
  }
}

export function setHomePresentation(mode: HomePresentation) {
  session = mode;
  try {
    localStorage.setItem(key, mode);
    session = undefined;
  } catch {
    // The current session can still change modes when browser storage is blocked.
  }
  window.dispatchEvent(new Event(event));
}

export function subscribeHomePresentation(refresh: () => void) {
  window.addEventListener(event, refresh);
  window.addEventListener('storage', refresh);
  return () => {
    window.removeEventListener(event, refresh);
    window.removeEventListener('storage', refresh);
  };
}
