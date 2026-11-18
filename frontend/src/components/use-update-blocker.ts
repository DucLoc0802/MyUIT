'use client';
import { useEffect } from 'react';
import { blockUpdate } from '@/lib/update-safety';
export function useUpdateBlocker(active: boolean) {
  useEffect(() => {
    if (active) return blockUpdate();
  }, [active]);
}
