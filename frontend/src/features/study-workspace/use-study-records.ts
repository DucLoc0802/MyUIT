'use client';

import { useEffect, useState } from 'react';
import { subscribeLocalData } from '@/local-db/database';
import type { StoreName } from '@/local-db/types';
import { StudyRepository } from '@/local-db/repositories/study.repository';
import { GoalsRepository } from '@/local-db/repositories/goals.repository';

function useStudyRecords<T>(
  store: StoreName,
  read: () => Promise<T[]>,
  enabled = true,
) {
  const [state, setState] = useState<{
    rows: T[];
    error: string;
    loading: boolean;
  }>({
    rows: [],
    error: '',
    loading: true,
  });
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let revision = 0;
    async function refresh() {
      const current = ++revision;
      try {
        const rows = await read();
        if (active && revision === current)
          setState({ rows, error: '', loading: false });
      } catch {
        if (active && revision === current)
          setState((previous) => ({
            ...previous,
            error: 'Không đọc được dữ liệu đã lưu.',
            loading: false,
          }));
      }
    }
    const unsubscribe = subscribeLocalData(({ store: changed }) => {
      if (changed === store) void refresh();
    });
    void refresh();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [store, read, enabled]);
  return state;
}

export const useStudyTasks = () =>
  useStudyRecords('study_tasks', StudyRepository.tasks);
export const usePersonalNotes = (enabled: boolean) =>
  useStudyRecords('study_notes', StudyRepository.notes, enabled);
export const useGoalNotes = (enabled: boolean) =>
  useStudyRecords('goals', GoalsRepository.getGoals, enabled);
