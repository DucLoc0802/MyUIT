import { LocalDatabase } from '../database.ts';
import type { LocalAcademicPlan } from '../types.ts';
import type { SemesterPlan } from '../../../domain/academic/semester-plan.rules.ts';

const DEFAULT_ACADEMIC_PLAN: LocalAcademicPlan = {
  id: 'default',
  attempts: [],
  updatedAt: new Date().toISOString(),
};

export class AcademicRepository {
  static async getAcademicPlan(): Promise<LocalAcademicPlan> {
    const existing = await LocalDatabase.get<LocalAcademicPlan>(
      'academic_plans',
      'default',
    );
    return existing ?? structuredClone(DEFAULT_ACADEMIC_PLAN);
  }

  static async saveAcademicPlan(
    plan: SemesterPlan | LocalAcademicPlan,
    expectedRevision?: number,
  ): Promise<LocalAcademicPlan> {
    if (!Array.isArray(plan.attempts))
      throw new Error('Danh sách kết quả học tập không hợp lệ.');
    return LocalDatabase.transaction(
      ['academic_plans'],
      'readwrite',
      async (tx) => {
        const existing = await tx.get<LocalAcademicPlan>(
          'academic_plans',
          'default',
        );
        if (
          expectedRevision !== undefined &&
          expectedRevision !== (existing?.revision ?? 0)
        )
          throw new Error(
            'Kế hoạch đã được cập nhật ở tab khác. Tải lại dữ liệu trước khi lưu.',
          );
        const updated: LocalAcademicPlan = {
          ...existing,
          ...plan,
          id: 'default',
          revision: (existing?.revision ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        };
        await tx.put('academic_plans', updated);
        return updated;
      },
    );
  }
}
