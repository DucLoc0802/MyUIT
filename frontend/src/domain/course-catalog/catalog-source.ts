// Compatibility boundary for enriched browser-local catalog rows.
// One filtering/ranking algorithm lives in domain; the public projection is unchanged.
export {
  searchCatalogRows as searchCatalog,
  normalizeCourseText,
} from './catalog.rules.ts';
export type {
  RequirementType,
  RelationshipType,
  CatalogOptions,
  CatalogProgram,
  CatalogClassification,
  CatalogRequirement,
  CatalogCourse,
  CatalogSourceDataset as CatalogDataset,
  CatalogQuery,
  CatalogResult,
} from './catalog.rules.ts';
