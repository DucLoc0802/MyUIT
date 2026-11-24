'use client';
import { useSyncExternalStore, type ReactNode } from 'react';
import {
  appearanceSnapshot,
  appearanceServerSnapshot,
  subscribeAppearance,
} from '@/shell/theme/appearance';

export function useAppearance() {
  return useSyncExternalStore(
    subscribeAppearance,
    appearanceSnapshot,
    appearanceServerSnapshot,
  );
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  // Subscribe on every route, including authentication and portal surfaces.
  useAppearance();
  return children;
}
