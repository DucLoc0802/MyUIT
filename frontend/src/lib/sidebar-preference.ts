export const SIDEBAR_KEY = 'myuit:sidebar:collapsed';
const eventName = 'myuit:sidebar-preference';
export const sidebarBootstrap = `try{document.documentElement.dataset.sidebarCollapsed=localStorage.getItem('${SIDEBAR_KEY}')==='true'?'true':'false'}catch{}`;
export function sidebarSnapshot() {
  return document.documentElement.dataset.sidebarCollapsed === 'true';
}
export function sidebarServerSnapshot() {
  return false;
}
export function setSidebarCollapsed(value: boolean) {
  document.documentElement.dataset.sidebarCollapsed = String(value);
  try {
    localStorage.setItem(SIDEBAR_KEY, String(value));
  } catch {
    /* Still works for this page when storage is unavailable. */
  }
  window.dispatchEvent(new Event(eventName));
}
export function subscribeSidebar(listener: () => void) {
  function storage(event: StorageEvent) {
    if (event.key === SIDEBAR_KEY || event.key === null) {
      document.documentElement.dataset.sidebarCollapsed =
        event.newValue === 'true' ? 'true' : 'false';
      listener();
    }
  }
  window.addEventListener(eventName, listener);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener('storage', storage);
  };
}
