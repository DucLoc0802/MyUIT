'use client';
import { useEffect } from 'react';
import { blockUpdate } from '@/lib/update-safety';
export function useUpdateBlocker(active: boolean, scope?: string) {
  useEffect(() => {
    if (active) return blockUpdate(scope);
  }, [active, scope]);
}
