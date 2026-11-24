export type {
  CatalogCourse,
  CatalogProgram,
  CatalogResult,
} from '../../domain/course-catalog/catalog.rules.ts';
export type { CatalogOptions } from '../../domain/course-catalog/catalog.rules.ts';

export function requirementLabel(value: string | null | undefined) {
  if (value === 'optional') return 'Tùy chọn theo lộ trình';
  return value === 'required'
    ? 'Bắt buộc'
    : value === 'elective'
      ? 'Tự chọn'
      : 'Chưa có thông tin';
}
