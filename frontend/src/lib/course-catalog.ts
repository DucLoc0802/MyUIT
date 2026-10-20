export type {
  CatalogCourse,
  CatalogProgram,
  CatalogResult,
} from '../../../backend/src/course-catalog/catalog.rules';
import type { CatalogProgram } from '../../../backend/src/course-catalog/catalog.rules';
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
