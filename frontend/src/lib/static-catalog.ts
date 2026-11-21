import type {
  CatalogCourse,
  CatalogDataset,
  CatalogOptions,
  CatalogQuery,
  CatalogResult,
} from '../domain/course-catalog/catalog-source.ts';
import { searchCatalog } from '../domain/course-catalog/catalog-source.ts';
import {
  publicCurriculum,
  type CurriculumDetail,
} from '../domain/curricula/curriculum.presentation.ts';
import type { NormalizedCurriculum } from '../domain/curricula/curriculum.rules.ts';
import { specializationsFor } from '../domain/curricula/curriculum.rules.ts';
import catalogDataRaw from '../static-data/course-catalog.json';

const catalogDataset = catalogDataRaw as unknown as CatalogDataset;

export { default as CURRICULA_PROGRAMS } from '../static-data/curricula-index.json';
import curriculaIndex from '../static-data/curricula-index.json';

export class StaticCatalogService {
  static getOptions(): CatalogOptions {
    return {
      programs: catalogDataset.programs,
      recommendedProgramId: null,
    };
  }
  static programCourses(programId: string): CatalogCourse[] {
    return catalogDataset.courses.filter((course) =>
      course.classifications.some((c) => c.programId === programId),
    );
  }

  static search(query: CatalogQuery): CatalogResult {
    return searchCatalog(catalogDataset, query);
  }

  static getCourse(code: string): CatalogCourse | null {
    const found = catalogDataset.courses.find(
      (c) => c.code.toUpperCase() === code.toUpperCase(),
    );
    return found ?? null;
  }

  static getCourseByCode(code: string): CatalogCourse | null {
    return this.getCourse(code);
  }

  static getCurricula() {
    return curriculaIndex;
  }

  static getCurriculaList() {
    return curriculaIndex;
  }

  static async getRawCurriculum(
    id: string,
  ): Promise<NormalizedCurriculum | null> {
    let raw: NormalizedCurriculum | null = null;
    switch (id) {
      case 'an-toan-thong-tin':
        raw = (await import('../static-data/curricula/an-toan-thong-tin.json'))
          .default;
        break;
      case 'cong-nghe-thong-tin':
        raw = (
          await import('../static-data/curricula/cong-nghe-thong-tin.json')
        ).default;
        break;
      case 'he-thong-thong-tin':
        raw = (await import('../static-data/curricula/he-thong-thong-tin.json'))
          .default;
        break;
      case 'khoa-hoc-du-lieu':
        raw = (await import('../static-data/curricula/khoa-hoc-du-lieu.json'))
          .default;
        break;
      case 'khoa-hoc-may-tinh':
        raw = (await import('../static-data/curricula/khoa-hoc-may-tinh.json'))
          .default;
        break;
      case 'ky-thuat-may-tinh':
        raw = (await import('../static-data/curricula/ky-thuat-may-tinh.json'))
          .default;
        break;
      case 'ky-thuat-phan-mem':
        raw = (await import('../static-data/curricula/ky-thuat-phan-mem.json'))
          .default;
        break;
      case 'mang-may-tinh-va-truyen-thong-du-lieu':
        raw = (
          await import('../static-data/curricula/mang-may-tinh-va-truyen-thong-du-lieu.json')
        ).default;
        break;
      case 'thiet-ke-vi-mach':
        raw = (await import('../static-data/curricula/thiet-ke-vi-mach.json'))
          .default;
        break;
      case 'thuong-mai-dien-tu':
        raw = (await import('../static-data/curricula/thuong-mai-dien-tu.json'))
          .default;
        break;
      case 'tri-tue-nhan-tao':
        raw = (await import('../static-data/curricula/tri-tue-nhan-tao.json'))
          .default;
        break;
      case 'truyen-thong-da-phuong-tien':
        raw = (
          await import('../static-data/curricula/truyen-thong-da-phuong-tien.json')
        ).default;
        break;
      default:
        return null;
    }
    return raw;
  }
  static async getCurriculum(
    id: string,
    specializationId = '',
  ): Promise<CurriculumDetail | null> {
    const raw = await this.getRawCurriculum(id);
    if (!raw) return null;
    if (
      specializationId &&
      !specializationsFor(raw).some((s) => s.id === specializationId)
    )
      throw new Error('Chuyên ngành tham khảo không được hỗ trợ.');
    return publicCurriculum(raw, id, specializationId) as CurriculumDetail;
  }
}
