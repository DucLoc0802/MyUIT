import catalogRaw from '../static-data/course-catalog.json';
import { teachingDataset } from '../static-data/teaching-plans.ts';
import type { CatalogDataset } from '../domain/course-catalog/catalog.rules.ts';
import { StaticCatalogService } from './static-catalog.ts';
import { buildAcademicCatalog } from '../domain/academic/manual-catalog.rules.ts';
let cached: ReturnType<typeof load> | undefined;
async function load() {
  const curricula = await Promise.all(
    StaticCatalogService.getCurriculaList().map((p) =>
      StaticCatalogService.getRawCurriculum(p.id),
    ),
  );
  return buildAcademicCatalog(
    catalogRaw as CatalogDataset,
    teachingDataset,
    curricula.filter((p) => p !== null),
  );
}
export function getAcademicCatalog() {
  cached ??= load().catch((error) => {
    cached = undefined;
    throw error;
  });
  return cached;
}
