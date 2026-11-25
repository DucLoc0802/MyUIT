import { LocalDatabase } from '../database.ts';
import type { LocalTimetableImport } from '../types.ts';
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonical(item)]),
    );
  return value;
}

export class ImportsRepository {
  static async getLatestImport(): Promise<LocalTimetableImport | null> {
    const all =
      (await LocalDatabase.getAll<LocalTimetableImport>('timetable_imports')).filter((item) => item.kind !== 'ics');
    if (all.length === 0) return null;
    all.sort(
      (a, b) =>
        new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime(),
    );
    return all[0] ?? null;
  }

  static async getImport(id: string): Promise<LocalTimetableImport | null> {
    return LocalDatabase.get<LocalTimetableImport>('timetable_imports', id);
  }

  static async saveImport(
    item: LocalTimetableImport,
  ): Promise<LocalTimetableImport> {
    if (
      !item.id ||
      !Array.isArray(item.sections) ||
      !item.sections.length ||
      item.sections.length > 12000 ||
      new Set(item.sections.map((s) => s.code)).size !== item.sections.length
    )
      throw new Error('Danh mục lớp không hợp lệ hoặc có mã trùng.');
    return LocalDatabase.transaction(
      ['timetable_imports', 'registration_plans'],
      'readwrite',
      async (tx) => {
        const all = await tx.all<LocalTimetableImport>('timetable_imports');
        const normalized = JSON.stringify(canonical(item.sections));
        const equal = all.find(
          (i) => JSON.stringify(canonical(i.sections)) === normalized,
        );
        if (equal) return equal;
        const existing = all.find((i) => i.id === item.id);
        if (existing)
          throw new Error(
            'Không thể ghi đè danh mục hiện có bằng nội dung khác. Hãy nhập thành danh mục mới.',
          );
        await tx.put('timetable_imports', item);
        return item;
      },
    );
  }

  static async deleteImport(id: string): Promise<void> {
    return LocalDatabase.transaction(
      ['timetable_imports', 'registration_plans'],
      'readwrite',
      async (tx) => {
        const plans = await tx.all<{ id: string; importId?: string }>(
          'registration_plans',
        );
        if (plans.some((p) => p.importId === id))
          throw new Error(
            'Danh mục đang được phương án sử dụng; chưa thể xóa.',
          );
        await tx.delete('timetable_imports', id);
      },
    );
  }
}
