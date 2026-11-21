import { LocalDatabase } from '../database.ts';
import type { LocalGoal } from '../types.ts';
import type { DailyEntry } from '../../domain/learning-goals/goals.ts';

export class GoalsRepository {
  static async getGoals(): Promise<LocalGoal[]> {
    const goals = await LocalDatabase.getAll<LocalGoal>('goals');
    return goals.sort(
      (a, b) =>
        new Date(b.createdAt ?? 0).getTime() -
        new Date(a.createdAt ?? 0).getTime(),
    );
  }

  static async getGoal(id: string): Promise<LocalGoal | null> {
    return LocalDatabase.get<LocalGoal>('goals', id);
  }

  static async saveGoal(
    goal: Omit<LocalGoal, 'updatedAt'> & {
      createdAt?: string;
      updatedAt?: string;
    },
  ): Promise<LocalGoal> {
    const now = new Date().toISOString();
    return LocalDatabase.transaction(['goals'], 'readwrite', async (tx) => {
      const existing = await tx.get<LocalGoal>('goals', goal.id);
      if (existing && goal.updatedAt && goal.updatedAt !== existing.updatedAt)
        throw new Error('Mục tiêu đã thay đổi; tải lại trước khi lưu.');
      const complete: LocalGoal = {
        ...goal,
        entries: existing?.entries ?? goal.entries,
        createdAt: existing?.createdAt ?? goal.createdAt ?? now,
        updatedAt: now,
      };
      await tx.put('goals', complete);
      return complete;
    });
  }

  static async deleteGoal(id: string): Promise<void> {
    await LocalDatabase.delete('goals', id);
  }

  static async checkIn(
    goalId: string,
    date: string,
    checkedIn: boolean,
  ): Promise<LocalGoal> {
    return LocalDatabase.transaction(['goals'], 'readwrite', async (tx) => {
      const goal = await tx.get<LocalGoal>('goals', goalId);
      if (!goal) throw new Error('Không tìm thấy mục tiêu học tập.');
      const entries: DailyEntry[] = [...goal.entries];
      const existingIndex = entries.findIndex((e) => e.date === date);
      if (existingIndex >= 0) {
        entries[existingIndex] = {
          ...entries[existingIndex]!,
          checkedIn,
        };
      } else {
        entries.push({
          date,
          checkedIn,
          note: '',
          rating: null,
        });
      }
      entries.sort((a, b) => a.date.localeCompare(b.date));
      const updated = { ...goal, entries, updatedAt: new Date().toISOString() };
      await tx.put('goals', updated);
      return updated;
    });
  }

  static async updateJournal(
    goalId: string,
    date: string,
    patch: { note?: string; rating?: number | null },
  ): Promise<LocalGoal> {
    return LocalDatabase.transaction(['goals'], 'readwrite', async (tx) => {
      const goal = await tx.get<LocalGoal>('goals', goalId);
      if (!goal) throw new Error('Không tìm thấy mục tiêu học tập.');
      const entries: DailyEntry[] = [...goal.entries];
      const existingIndex = entries.findIndex((e) => e.date === date);
      if (existingIndex >= 0) {
        entries[existingIndex] = {
          ...entries[existingIndex]!,
          ...(patch.note !== undefined ? { note: patch.note } : {}),
          ...(patch.rating !== undefined ? { rating: patch.rating } : {}),
        };
      } else {
        entries.push({
          date,
          checkedIn: false,
          note: patch.note ?? '',
          rating: patch.rating ?? null,
        });
      }
      entries.sort((a, b) => a.date.localeCompare(b.date));
      const updated = { ...goal, entries, updatedAt: new Date().toISOString() };
      await tx.put('goals', updated);
      return updated;
    });
  }
}
