export type {
  CatalogCourse,
  CatalogProgram,
  CatalogResult,
} from '../domain/course-catalog/catalog.rules.ts';
import type { CatalogProgram } from '../domain/course-catalog/catalog.rules.ts';
export interface CatalogOptions {
  programs: CatalogProgram[];
  recommendedProgramId: string | null;
}
export function requirementLabel(value: string | null | undefined) {
  if (value === 'optional') return 'Tùy chọn theo lộ trình';
  return value === 'required'
    ? 'Bắt buộc'
    : value === 'elective'
      ? 'Tự chọn'
      : 'Chưa có thông tin';
}
