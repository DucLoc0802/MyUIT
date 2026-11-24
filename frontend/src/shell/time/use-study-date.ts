'use client';
import { useSyncExternalStore } from 'react';
import { studyDate } from '@/domain/study/study';

function subscribe(refresh: () => void) {
  const tick = () => {
    refresh();
    timer = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 10);
  };
  let timer = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 10);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}

export function useStudyDate() {
  return useSyncExternalStore(
    subscribe,
    () => studyDate(Date.now()),
    () => '',
  );
}
