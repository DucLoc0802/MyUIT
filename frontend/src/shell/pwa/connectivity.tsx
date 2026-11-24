'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type ConnectionState = 'checking' | 'online' | 'offline' | 'degraded';
type Connectivity = {
  state: ConnectionState;
  lastCheckedAt: number | null;
  checkAgain: () => void;
};

const initial = { state: 'checking', lastCheckedAt: null } as const;
const ConnectivityContext = createContext<Connectivity>({
  ...initial,
  checkAgain: () => {},
});

export function useConnectivity() {
  return useContext(ConnectivityContext);
}

export function connectionUnavailable(state: ConnectionState) {
  return state === 'offline' || state === 'degraded';
}

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] =
    useState<Pick<Connectivity, 'state' | 'lastCheckedAt'>>(initial);
  const retry = useRef<() => void>(() => {});
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: AbortController | undefined;
    let active = true;
    let state: ConnectionState = 'checking';
    let failures = 0;
    let checkedAt = 0;

    const publish = (next: ConnectionState) => {
      state = next;
      setStatus({ state, lastCheckedAt: Date.now() });
    };
    const schedule = (delay: number) => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(check, delay);
    };
    function offline() {
      clearTimeout(timer);
      const request = pending;
      pending = undefined;
      request?.abort();
      failures = 0;
      publish('offline');
    }
    async function check() {
      if (!navigator.onLine) return offline();
      if (pending || document.hidden) return;
      clearTimeout(timer);
      const request = new AbortController();
      pending = request;
      checkedAt = Date.now();
      const timeout = setTimeout(() => request.abort(), 3500);
      try {
        const response = await fetch('/myuit-connectivity.txt', {
          signal: request.signal,
          cache: 'no-store',
          redirect: 'error',
        });
        const valid =
          response.ok &&
          !response.redirected &&
          response.headers.get('content-type')?.startsWith('text/plain') &&
          (await response.text()).trim() === 'myuit-reachable-v1';
        if (!valid) throw new Error('Invalid reachability response');
        if (!active || pending !== request) return;
        failures = 0;
        publish('online');
        schedule(45000);
      } catch {
        if (!active || pending !== request) return;
        if (!navigator.onLine) return offline();
        failures++;
        if (state !== 'online' || failures >= 2) publish('degraded');
        schedule(
          failures === 1
            ? 2500
            : Math.min(60000, 6000 * 2 ** Math.min(failures - 2, 4)),
        );
      } finally {
        clearTimeout(timeout);
        if (pending === request) pending = undefined;
      }
    }
    const foreground = () => {
      if (document.hidden) clearTimeout(timer);
      else if (Date.now() - checkedAt > 2500) void check();
      else schedule(2500);
    };
    const online = () => void check();
    retry.current = foreground;
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    window.addEventListener('focus', foreground);
    document.addEventListener('visibilitychange', foreground);
    void check();
    return () => {
      active = false;
      clearTimeout(timer);
      pending?.abort();
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
      window.removeEventListener('focus', foreground);
      document.removeEventListener('visibilitychange', foreground);
    };
  }, []);
  return (
    <ConnectivityContext.Provider
      value={{ ...status, checkAgain: () => retry.current() }}
    >
      {children}
    </ConnectivityContext.Provider>
  );
}
