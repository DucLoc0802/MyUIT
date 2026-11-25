'use client';

import { useRef, useState } from 'react';
import { useUpdateBlocker } from '@/shell/pwa/use-update-blocker';

export function useStudyWrite(dirty = false) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useUpdateBlocker(dirty || busy);

  async function write(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Không lưu được dữ liệu.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, write };
}
