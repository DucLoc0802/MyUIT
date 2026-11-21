'use client';
import { createContext, useContext } from 'react';
import { useSearchParams } from 'next/navigation';
export const GlassLocation = createContext<{
  search: string;
  update: (search: string) => void;
} | null>(null);
export function useModuleSearchParams() {
  const glass = useContext(GlassLocation);
  const standalone = useSearchParams();
  return glass ? new URLSearchParams(glass.search) : standalone;
}
