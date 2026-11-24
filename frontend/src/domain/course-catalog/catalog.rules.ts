// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
export type RequirementType = 'required' | 'elective' | 'optional';
export type RelationshipType = 'prerequisite' | 'prior' | 'corequisite';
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
interface Sourced {
  sourceReference: string;
}
export interface CatalogDataset {
  version: 1;
  programs: (CatalogProgram & Sourced)[];
  courses: (Omit<
    CatalogCourse,
    'classifications' | 'requirements' | 'technologies'
  > & {
    sourceReference: string;
    creditsSource: string | null;
    descriptionSource?: string;
    classifications: (CatalogClassification & Sourced)[];
    requirements: (CatalogRequirement & Sourced)[];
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

export function normalizeCourseText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

// Explicit projection keeps internal source references and any stored metadata private.
export function publicCourse(
  course: CatalogCourse,
): CatalogCourse {
  return {
    code: course.code,
    name: course.name,
    description: course.description,
    credits: course.credits,
    classifications: course.classifications.map(
      ({ programId, knowledgeGroup, requirementType, ...context }) => ({
        programId,
        knowledgeGroup,
        requirementType,
        ...Object.fromEntries(
          Object.entries(context).filter(([key]) =>
            [
              'credits',
              'specializationId',
              'recommendedSemester',
              'electiveGroup',
              'knowledgeGroups',
              'specializations',
            ].includes(key),
          ),
        ),
      }),
    ),
    requirements: course.requirements.map(
      ({ programId, type, status, courseCodes }) => ({
        programId,
        type,
        status,
        courseCodes: [...courseCodes],
      }),
    ),
  };
}

export function searchCatalogRows(
  data: CatalogSourceDataset,
  query: CatalogQuery,
): CatalogResult {
  const { programId, major, knowledgeGroup } = query;
  const requirementType = query.requirementType ?? 'all';
  const contextRequired =
    !programId && (requirementType !== 'all' || !!knowledgeGroup);
  const q = normalizeCourseText(query.q ?? '');
  const page = query.page ?? 1,
    pageSize = query.pageSize ?? 20;
  const selected = data.programs.find((p) => p.id === programId);
  const items = data.courses
    .filter((course) => {
      if (
        contextRequired ||
        (programId && (!selected || (major && selected.major !== major)))
      )
        return false;
      // Search course fields verbatim; never strip a class-section suffix.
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
      const aExact = normalizeCourseText(a.code) === q,
        bExact = normalizeCourseText(b.code) === q;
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

export function searchCatalog(data: CatalogDataset, query: CatalogQuery): CatalogResult {
 const result = searchCatalogRows(data, query);
 return { ...result, items: result.items.map(publicCourse) };
}

// Curator input is validated as a closed format, not trusted as a TypeScript cast.
export function parseCatalog(value: unknown): CatalogDataset {
  const fail = (message: string): never => {
    throw new Error(`Invalid course catalog: ${message}`);
  };
  const record = (
    v: unknown,
    keys: string[],
    optionalKeys: string[] = [],
  ): Record<string, unknown> => {
    if (!v || typeof v !== 'object' || Array.isArray(v))
      return fail('expected object');
    const r = v as Record<string, unknown>;
    if (
      Object.keys(r).some(
        (k) => !keys.includes(k) && !optionalKeys.includes(k),
      ) ||
      keys.some((k) => !(k in r))
    )
      return fail('unexpected or missing fields');
    return r;
  };
  const list = (v: unknown): unknown[] =>
    Array.isArray(v) && v.length <= 10000 ? v : fail('expected bounded array');
  const string = (v: unknown, max = 200): string =>
    typeof v === 'string' &&
    v.trim().length > 0 &&
    v.length <= max &&
    v === v.trim()
      ? v
      : fail('invalid string');
  const optional = (v: unknown, max = 200): string | null =>
    v === null ? null : string(v, max);
  const unique = (v: string[]) => {
    if (new Set(v).size !== v.length) fail('duplicate identity');
  };
  const code = (v: unknown) => {
    const s = string(v, 40);
    if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(s))
      fail('expected course code, not section code');
    return s;
  };
  const root = record(value, ['version', 'programs', 'courses']);
  if (root.version !== 1) fail('unsupported version');
  const programs = list(root.programs).map((v) => {
    const r = record(v, [
      'id',
      'major',
      'curriculumVersion',
      'knowledgeGroups',
      'sourceReference',
    ]);
    const id = string(r.id, 80);
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) fail('invalid program identity');
    const knowledgeGroups = list(r.knowledgeGroups).map((v) => string(v, 100));
    unique(knowledgeGroups);
    return {
      id,
      major: string(r.major, 120),
      curriculumVersion: string(r.curriculumVersion, 120),
      knowledgeGroups,
      sourceReference: string(r.sourceReference, 2000),
    };
  });
  unique(programs.map((p) => p.id));
  const program = (v: unknown) => {
    const id = string(v, 80);
    if (!programs.some((p) => p.id === id)) fail('unknown program');
    return id;
  };
  const courses = list(root.courses).map((v) => {
    const r = record(
      v,
      [
        'code',
        'name',
        'description',
        'credits',
        'creditsSource',
        'sourceReference',
        'classifications',
        'requirements',
      ],
      ['descriptionSource'],
    );
    const credits = r.credits;
    if (
      credits !== null &&
      (typeof credits !== 'number' ||
        !Number.isFinite(credits) ||
        credits < 0 ||
        credits > 100 ||
        Math.abs(credits * 100 - Math.round(credits * 100)) > 1e-8)
    )
      fail('invalid credits');
    const creditsSource = optional(r.creditsSource, 2000);
    if (credits !== null && !creditsSource)
      fail('credits require verification source');
    const classifications = list(r.classifications).map((v) => {
      const c = record(
        v,
        ['programId', 'knowledgeGroup', 'requirementType', 'sourceReference'],
        [
          'credits',
          'specializationId',
          'recommendedSemester',
          'electiveGroup',
          'knowledgeGroups',
          'specializations',
        ],
      );
      const programId = program(c.programId),
        knowledgeGroup = optional(c.knowledgeGroup, 100);
      if (
        knowledgeGroup &&
        !programs
          .find((p) => p.id === programId)!
          .knowledgeGroups.includes(knowledgeGroup)
      )
        fail('unverified knowledge group');
      if (
        ![null, 'required', 'elective', 'optional'].includes(
          c.requirementType as string | null,
        )
      )
        fail('invalid requirement type');
      if (
        c.credits !== undefined &&
        c.credits !== null &&
        (typeof c.credits !== 'number' ||
          !Number.isFinite(c.credits) ||
          c.credits < 0 ||
          c.credits > 100 ||
          Math.abs(c.credits * 100 - Math.round(c.credits * 100)) > 1e-8)
      )
        fail('invalid contextual credits');
      if (
        c.recommendedSemester !== undefined &&
        c.recommendedSemester !== null &&
        (!Number.isInteger(c.recommendedSemester) ||
          Number(c.recommendedSemester) < 1 ||
          Number(c.recommendedSemester) > 80)
      )
        fail('invalid recommended semester');
      const knowledgeGroups =
        c.knowledgeGroups === undefined
          ? undefined
          : list(c.knowledgeGroups).map((g) => string(g, 100));
      if (knowledgeGroups) {
        unique(knowledgeGroups);
        if (
          knowledgeGroups.some(
            (g) =>
              !programs
                .find((p) => p.id === programId)!
                .knowledgeGroups.includes(g),
          )
        )
          fail('unknown contextual group');
      }
      const specializations =
        c.specializations === undefined
          ? undefined
          : list(c.specializations).map((v) => {
              const s = record(v, ['id', 'name', 'requirementType']);
              if (
                ![null, 'required', 'elective', 'optional'].includes(
                  s.requirementType as string | null,
                )
              )
                fail('invalid specialization requirement');
              return {
                id: string(s.id, 80),
                name: string(s.name, 120),
                requirementType: s.requirementType as RequirementType | null,
              };
            });
      if (specializations) unique(specializations.map((s) => s.id));
      return {
        programId,
        knowledgeGroup,
        requirementType: c.requirementType as RequirementType | null,
        sourceReference: string(c.sourceReference, 2000),
        ...(c.credits !== undefined
          ? { credits: c.credits as number | null }
          : {}),
        ...(c.specializationId !== undefined
          ? { specializationId: optional(c.specializationId, 80) }
          : {}),
        ...(c.recommendedSemester !== undefined
          ? { recommendedSemester: c.recommendedSemester as number | null }
          : {}),
        ...(c.electiveGroup !== undefined
          ? { electiveGroup: optional(c.electiveGroup, 100) }
          : {}),
        ...(knowledgeGroups ? { knowledgeGroups } : {}),
        ...(specializations ? { specializations } : {}),
      };
    });
    unique(classifications.map((c) => c.programId));
    const requirements = list(r.requirements).map((v) => {
      const c = record(v, [
        'programId',
        'type',
        'status',
        'courseCodes',
        'sourceReference',
      ]);
      const programId = program(c.programId);
      if (
        !['prerequisite', 'prior', 'corequisite'].includes(c.type as string) ||
        !['none', 'known'].includes(c.status as string)
      )
        fail('invalid relationship');
      const courseCodes = list(c.courseCodes).map(code);
      unique(courseCodes);
      if (
        (c.status === 'none' && courseCodes.length !== 0) ||
        (c.status === 'known' && courseCodes.length === 0)
      )
        fail('inconsistent relationship status');
      if (courseCodes.includes(r.code as string)) fail('self relationship');
      return {
        programId,
        type: c.type as RelationshipType,
        status: c.status as 'none' | 'known',
        courseCodes,
        sourceReference: string(c.sourceReference, 2000),
      };
    });
    unique(requirements.map((c) => `${c.programId}:${c.type}`));
    return {
      code: code(r.code),
      name: string(r.name),
      description: optional(r.description, 2000),
      ...(r.descriptionSource !== undefined
        ? { descriptionSource: string(r.descriptionSource, 2000) }
        : {}),
      credits: credits as number | null,
      creditsSource,
      sourceReference: string(r.sourceReference, 2000),
      classifications,
      requirements,
    };
  });
  unique(courses.map((c) => c.code));
  return { version: 1, programs, courses };
}

// Browser-local source rows retain verified enrichment; public projection remains separate.
export interface CatalogSourceDataset {
 version: 1; programs: CatalogProgram[];
 courses: (CatalogCourse & { sourceReference?: string; creditsSource?: string | null; descriptionSource?: string })[];
}
export interface CatalogOptions { programs: CatalogProgram[]; recommendedProgramId: string | null; }
