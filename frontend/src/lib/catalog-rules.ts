export type RequirementType = 'required' | 'elective' | 'optional';
export type RelationshipType = 'prerequisite' | 'prior' | 'corequisite';

export interface CatalogOptions {
  programs: CatalogProgram[];
  recommendedProgramId: string | null;
}

export interface CatalogProgram {
  id: string;
  major: string;
  curriculumVersion: string;
  knowledgeGroups: string[];
}

export interface CatalogClassification {
  programId: string;
  knowledgeGroup: string | null;
  requirementType: RequirementType | null;
  credits?: number | null;
  specializationId?: string | null;
  recommendedSemester?: number | null;
  electiveGroup?: string | null;
  knowledgeGroups?: string[];
  specializations?: {
    id: string;
    name: string;
    requirementType: RequirementType | null;
  }[];
}

export interface CatalogRequirement {
  programId: string;
  type: RelationshipType;
  status: 'none' | 'known';
  courseCodes: string[];
}

export interface CatalogCourse {
  code: string;
  name: string;
  description: string | null;
  credits: number | null;
  classifications: CatalogClassification[];
  requirements: CatalogRequirement[];
  technologies?: { id: string; name: string }[];
}

export interface CatalogDataset {
  version: 1;
  programs: CatalogProgram[];
  courses: (CatalogCourse & {
    sourceReference?: string;
    creditsSource?: string | null;
    descriptionSource?: string;
  })[];
}

export interface CatalogQuery {
  q?: string;
  major?: string;
  programId?: string;
  knowledgeGroup?: string;
  requirementType?: 'all' | RequirementType;
  page?: number;
  pageSize?: number;
}

export interface CatalogResult {
  items: CatalogCourse[];
  total: number;
  catalogCount: number;
  page: number;
  pageSize: number;
  contextRequired: boolean;
}

export function normalizeCourseText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function searchCatalog(
  data: CatalogDataset,
  query: CatalogQuery,
): CatalogResult {
  const { programId, major, knowledgeGroup } = query;
  const requirementType = query.requirementType ?? 'all';
  const contextRequired =
    !programId && (requirementType !== 'all' || !!knowledgeGroup);
  const q = normalizeCourseText(query.q ?? '');
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const selected = data.programs.find((p) => p.id === programId);

  const items = data.courses
    .filter((course) => {
      if (
        contextRequired ||
        (programId && (!selected || (major && selected.major !== major)))
      )
        return false;

      if (
        q &&
        !normalizeCourseText(course.code).includes(q) &&
        !normalizeCourseText(course.name).includes(q)
      )
        return false;

      const contexts = course.classifications.filter(
        (c) =>
          (!programId || c.programId === programId) &&
          (!major ||
            data.programs.some(
              (p) => p.id === c.programId && p.major === major,
            )),
      );

      if ((programId || major) && contexts.length === 0) return false;

      return (
        contexts.some(
          (c) =>
            (!knowledgeGroup ||
              c.knowledgeGroup === knowledgeGroup ||
              c.knowledgeGroups?.includes(knowledgeGroup)) &&
            (requirementType === 'all' ||
              c.requirementType === requirementType),
        ) ||
        (!programId && !major && !knowledgeGroup && requirementType === 'all')
      );
    })
    .sort((a, b) => {
      const aExact = normalizeCourseText(a.code) === q;
      const bExact = normalizeCourseText(b.code) === q;
      return Number(bExact) - Number(aExact) || a.code.localeCompare(b.code);
    });

  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    catalogCount: data.courses.length,
    page,
    pageSize,
    contextRequired,
  };
}
