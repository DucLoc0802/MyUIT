'use client';
import { useSyncExternalStore } from 'react';
function subscribe(callback: () => void) {
  const timer = setInterval(callback, 60000);
  return () => clearInterval(timer);
}
export function useCalendarClock() {
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 60000) * 60000,
    () => 0,
  );
}
