'use client';
import { useEffect, useState } from 'react';
import { loadCampusRooms, type CampusRoom } from '../campus-locations';

export function useCampusLocations() {
  const [rooms, setRooms] = useState<CampusRoom[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void loadCampusRooms()
      .then((value) => {
        if (active) {
          setRooms(value);
          setError('');
          setStatus('ready');
        }
      })
      .catch((issue) => {
        if (active) {
          setError(
            issue instanceof Error ? issue.message : 'Chưa đọc được địa điểm.',
          );
          setStatus('error');
        }
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return {
    rooms,
    status,
    error,
    retry: () => {
      setStatus('loading');
      setAttempt((n) => n + 1);
    },
  };
}
