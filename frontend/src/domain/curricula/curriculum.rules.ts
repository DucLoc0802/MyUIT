// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
import type { CatalogDataset } from '../course-catalog/catalog.rules.ts';
export interface SourceEvidence {
  file: string;
  line_start?: number;
  line_end?: number;
  raw_text?: string;
  sha256?: string;
}
export interface CurriculumGroup {
  group_id: string;
  name: string;
  parent_group_id: string | null;
  declared_credits: number | null;
  structural_kind: string;
  specialization_id?: string | null;
  source: SourceEvidence;
}
export interface CurriculumMember {
  course_code: string;
  course_name: string;
  credits_total: number | null;
  credits_theory: number | null;
  credits_practice: number | null;
  course_type: string;
  primary_group_id: string;
  group_ids: string[];
  specialization_ids?: string[];
  occurrences: {
    group_id: string;
    course_type: string;
    source: SourceEvidence;
    credits_total?: number | null;
    credits_theory?: number | null;
    credits_practice?: number | null;
    specialization_id?: string | null;
  }[];
}
export interface CurriculumSpecialization {
  id: string;
  name: string;
  required_credits: number;
  course_codes: string[];
  seminar_course_codes: string[];
  source: SourceEvidence;
}
export interface CourseChoice {
  rule: string;
  min_courses?: number;
  minimum_credits?: number;
  credits_each?: number;
  eligible_course_codes?: string[];
  eligible_by_specialization?: Record<string, string[]>;
  combination_requires_review?: boolean;
  excludes_from_requirement?: string;
}
export interface GraduationPathway {
  pathway_id: string;
  label: string;
  group_id: string;
  required_course_codes: string[];
  choose_courses: CourseChoice | null;
  credits_required: number | null;
  verification_status: string;
  conditions: Record<string, unknown>[];
  source: SourceEvidence;
}
export interface NormalizedCurriculum {
  schema_version: string;
  curriculum_id: string;
  program: { name: string; cohort: null; version: null; source_file: string };
  knowledge_groups: CurriculumGroup[];
  course_memberships: CurriculumMember[];
  requirements: Record<string, unknown>[];
  specializations?: CurriculumSpecialization[];
  alternative_slots: Record<string, unknown>[];
  graduation_pathways: {
    mode: string;
    pathways: GraduationPathway[];
    mandatory_companions: {
      course_codes: string[];
      credits: number;
      role: string;
      group_id: string;
    }[];
  };
  issues: {
    issue_id: string;
    title: string;
    description: string;
    resolution_status: string;
    blocks?: string[];
  }[];
  totals: { declared_program_total: number | null };
}
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const array = (v: unknown): v is unknown[] =>
  Array.isArray(v) && v.length <= 10000;
const numeric = (v: unknown) =>
  v === null ||
  (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1000);
const text = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0;
export function parseCurriculum(value: unknown): NormalizedCurriculum {
  const fail = (why: string): never => {
    throw Error('Invalid curriculum: ' + why);
  };
  if (
    !object(value) ||
    !text(value.curriculum_id) ||
    !/^[a-z0-9-]{1,80}$/.test(value.curriculum_id) ||
    !object(value.program) ||
    !text(value.program.name) ||
    value.program.cohort !== null ||
    value.program.version !== null ||
    !array(value.knowledge_groups) ||
    !array(value.course_memberships) ||
    !array(value.requirements) ||
    !object(value.graduation_pathways) ||
    !array(value.graduation_pathways.pathways) ||
    !array(value.issues)
  )
    fail('root');
  const d = value as unknown as NormalizedCurriculum;
  const groups = new Map<string, CurriculumGroup>(),
    codes = new Set<string>();
  for (const g of d.knowledge_groups) {
    if (
      !object(g) ||
      !text(g.group_id) ||
      groups.has(g.group_id) ||
      !text(g.name) ||
      !numeric(g.declared_credits) ||
      !object(g.source)
    )
      fail('group');
    groups.set(g.group_id, g);
  }
  for (const g of groups.values()) {
    if (g.parent_group_id && !groups.has(g.parent_group_id)) fail('parent');
    const seen = new Set<string>();
    let node: CurriculumGroup | undefined = g;
    while (node) {
      if (seen.has(node.group_id)) fail('group cycle');
      seen.add(node.group_id);
      node = groups.get(node.parent_group_id ?? '');
    }
  }
  for (const m of d.course_memberships) {
    if (
      !object(m) ||
      !text(m.course_code) ||
      !/^[A-Z]{2,4}\d{2,4}$/.test(m.course_code) ||
      codes.has(m.course_code) ||
      !text(m.course_name) ||
      !numeric(m.credits_total) ||
      !numeric(m.credits_theory) ||
      !numeric(m.credits_practice) ||
      !array(m.group_ids) ||
      !m.group_ids.length ||
      m.group_ids.some((id) => !groups.has(id)) ||
      !array(m.occurrences) ||
      !m.occurrences.length ||
      m.occurrences.some((o) => !object(o.source) || !groups.has(o.group_id))
    )
      fail('membership');
    codes.add(m.course_code);
  }
  const specs = new Set((d.specializations ?? []).map((s) => s.id));
  if (specs.size !== (d.specializations ?? []).length)
    fail('duplicate specialization');
  for (const s of d.specializations ?? []) {
    if (
      !text(s.id) ||
      !text(s.name) ||
      !numeric(s.required_credits) ||
      s.course_codes.some((c) => !codes.has(c)) ||
      s.seminar_course_codes.some((c) => !codes.has(c))
    )
      fail('specialization');
  }
  const checkCodes = (v: unknown) => {
    if (
      v !== undefined &&
      v !== null &&
      (!array(v) || v.some((c) => typeof c !== 'string' || !codes.has(c)))
    )
      fail('course reference');
  };
  for (const r of d.requirements) {
    if (!text(r.requirement_id) || !text(r.requirement_type))
      fail('requirement');
    if (r.scope_group_id && !groups.has(String(r.scope_group_id)))
      fail('requirement group');
    for (const key of ['scope_group_ids', 'eligible_group_ids', 'group_ids'])
      if (
        Array.isArray(r[key]) &&
        (r[key] as unknown[]).some((g) => !groups.has(String(g)))
      )
        fail('requirement groups');
    checkCodes(r.eligible_course_codes);
    if (object(r.detail)) checkCodes(r.detail.eligible_course_codes);
    if (Array.isArray(r.options))
      for (const o of r.options)
        if (object(o) && o.course_code && !codes.has(String(o.course_code)))
          fail('alternative');
  }
  const paths = new Set<string>();
  for (const p of d.graduation_pathways.pathways) {
    if (
      paths.has(p.pathway_id) ||
      !groups.has(p.group_id) ||
      !numeric(p.credits_required)
    )
      fail('pathway');
    paths.add(p.pathway_id);
    checkCodes(p.required_course_codes);
    checkCodes(p.choose_courses?.eligible_course_codes);
    for (const [s, cs] of Object.entries(
      p.choose_courses?.eligible_by_specialization ?? {},
    )) {
      if (!specs.has(s)) fail('pathway specialization');
      checkCodes(cs);
    }
  }
  return d;
}

export function selectedCourses(
  d: NormalizedCurriculum,
  specializationId: string,
) {
  const specific = new Set(
    specializationsFor(d)
      .filter((s) => s.id !== specializationId)
      .flatMap((s) =>
        d.knowledge_groups
          .filter((g) => g.specialization_id === s.id || g.group_id === s.id)
          .map((g) => g.group_id),
      ),
  );
  return d.course_memberships.filter((m) =>
    m.group_ids.some((g) => !specific.has(g)),
  );
}
export function specializationsFor(
  d: NormalizedCurriculum,
): CurriculumSpecialization[] {
  if (d.specializations?.length) return d.specializations;
  const r = d.requirements.find(
    (r) => r.scope === 'specialization' && Array.isArray(r.group_ids),
  );
  if (!r) return [];
  return (r.group_ids as string[]).map((id) => {
    const g = d.knowledge_groups.find((g) => g.group_id === id)!;
    return {
      id,
      name: g.name,
      required_credits: Number(r.minimum_credits_each),
      course_codes: d.course_memberships
        .filter((m) => m.group_ids.includes(id))
        .map((m) => m.course_code),
      seminar_course_codes: [],
      source: g.source,
    };
  });
}
export const memberType = (m: CurriculumMember, specializationId: string) => {
  const relevant = m.occurrences.filter(
    (o) => !o.specialization_id || o.specialization_id === specializationId,
  );
  return relevant.some((o) => o.course_type === 'compulsory')
    ? 'compulsory'
    : (relevant[0]?.course_type ?? 'unknown');
};
export interface CurriculumSelectionInput {
  versionId: string;
  specializationId: string;
  pathwayId: string;
  seminarCourseCodes: string[];
  allocations: { courseCode: string; groupId: string }[];
}
export function validateCurriculumSelection(
  d: NormalizedCurriculum,
  input: CurriculumSelectionInput,
) {
  const reject = (m: string): never => {
    throw Error(m);
  };
  if (
    input.specializationId &&
    !specializationsFor(d).some((s) => s.id === input.specializationId)
  )
    reject('Chuyên ngành không thuộc chương trình.');
  const pathway = d.graduation_pathways.pathways.find(
    (p) => p.pathway_id === input.pathwayId,
  );
  if (input.pathwayId && !pathway) reject('Phương án tốt nghiệp không hợp lệ.');
  if (
    !Array.isArray(input.seminarCourseCodes) ||
    input.seminarCourseCodes.length > 30 ||
    new Set(input.seminarCourseCodes).size !== input.seminarCourseCodes.length
  )
    reject('Danh sách chuyên đề không hợp lệ.');
  const choice = pathway?.choose_courses;
  const eligible = choice?.eligible_by_specialization
    ? (choice.eligible_by_specialization[input.specializationId] ?? [])
    : (choice?.eligible_course_codes ?? []);
  if (input.seminarCourseCodes.some((c) => !eligible.includes(c)))
    reject(
      'Môn chuyên đề không phù hợp với phương án hoặc chuyên ngành đã chọn.',
    );
  if (
    choice?.rule === 'choose_one_course' &&
    input.seminarCourseCodes.length > 1
  )
    reject('Chỉ chọn một chuyên đề cho phương án này.');
  const seen = new Set<string>();
  if (!Array.isArray(input.allocations) || input.allocations.length > 1000)
    reject('Phân bổ tín chỉ không hợp lệ.');
  const members = selectedCourses(d, input.specializationId);
  for (const a of input.allocations) {
    const m = members.find((m) => m.course_code === a.courseCode),
      g = d.knowledge_groups.find((g) => g.group_id === a.groupId);
    if (!m || !g || seen.has(a.courseCode) || !m.group_ids.includes(a.groupId))
      reject(
        'Mỗi môn chỉ được phân bổ một lần vào nhóm hợp lệ; môn ngoài danh sách cần xét duyệt.',
      );
    if (g?.specialization_id && g.specialization_id !== input.specializationId)
      reject('Nhóm không thuộc chuyên ngành đã chọn.');
    const isUnder = (id: string, parent: string): boolean => {
      const g = d.knowledge_groups.find((g) => g.group_id === id);
      return (
        id === parent ||
        (!!g?.parent_group_id && isUnder(g.parent_group_id, parent))
      );
    };
    if (
      input.seminarCourseCodes.includes(a.courseCode) &&
      !isUnder(a.groupId, 'graduation')
    )
      reject(
        'Môn đã chọn làm chuyên đề tốt nghiệp không được tính vào nhóm tín chỉ khác.',
      );
    seen.add(a.courseCode);
  }
  const hasUnknownCredits = input.seminarCourseCodes.some(
    (c) =>
      d.course_memberships.find((m) => m.course_code === c)?.credits_total ===
      null,
  );
  const seminarCredits = hasUnknownCredits
    ? null
    : input.seminarCourseCodes.reduce(
        (n, c) =>
          n +
          (d.course_memberships.find((m) => m.course_code === c)
            ?.credits_total ?? 0),
        0,
      );
  const minCredits = choice?.minimum_credits ?? choice?.credits_each ?? 0;
  const enough =
    !!choice &&
    input.seminarCourseCodes.length >= (choice.min_courses ?? 1) &&
    seminarCredits !== null &&
    seminarCredits >= minCredits;
  return {
    seminarCredits,
    seminarCreditRequirement: minCredits || null,
    seminarCreditState: !choice
      ? 'not_applicable'
      : seminarCredits === null ||
          (!choice.minimum_credits &&
            !choice.credits_each &&
            !choice.min_courses)
        ? 'unknown'
        : enough
          ? 'credit_amount_met'
          : 'insufficient',
    requiresReview:
      !!choice?.combination_requires_review &&
      input.seminarCourseCodes.length > 1,
    graduationEligibility: 'unverified' as const,
  };
}

// Enrich the established catalog snapshot. Existing course identity fields, descriptions,
// prerequisite relationships and source data always win over curriculum observations.
export function mergeCurriculaCatalog(
  base: CatalogDataset,
  documents: NormalizedCurriculum[],
): CatalogDataset {
  const result = structuredClone(base);
  for (const d of documents) {
    const id = 'reference-' + d.curriculum_id;
    if (result.programs.some((p) => p.id === id))
      throw Error('Reference identity collision');
    result.programs.push({
      id,
      major: d.program.name,
      curriculumVersion: 'Tham khảo — chưa xác minh khóa áp dụng',
      knowledgeGroups: d.knowledge_groups
        .map((g) => g.name)
        .filter((g, i, all) => all.indexOf(g) === i),
      sourceReference: 'data/current/curricula/' + d.curriculum_id + '.json',
    });
    for (const m of d.course_memberships) {
      let course = result.courses.find((c) => c.code === m.course_code);
      if (!course) {
        course = {
          code: m.course_code,
          name: m.course_name,
          credits: null,
          description: null,
          creditsSource: null,
          sourceReference:
            'data/current/curricula/' + d.curriculum_id + '.json',
          classifications: [],
          requirements: [],
        };
        result.courses.push(course);
      }
      const specific = (m.specialization_ids?.length ?? 0) > 0;
      course.classifications.push({
        programId: id,
        knowledgeGroup:
          d.knowledge_groups.find(
            (g) =>
              g.group_id ===
              ((m.specialization_ids?.length ?? 0) > 1
                ? d.knowledge_groups.find(
                    (g) => g.group_id === m.primary_group_id,
                  )?.parent_group_id
                : m.primary_group_id),
          )?.name ?? null,
        knowledgeGroups: m.group_ids
          .map((id) => d.knowledge_groups.find((g) => g.group_id === id)!.name)
          .filter((n, i, all) => all.indexOf(n) === i),
        specializations: specializationsFor(d)
          .filter(
            (s) =>
              s.course_codes.includes(m.course_code) ||
              s.seminar_course_codes.includes(m.course_code),
          )
          .map((s) => ({
            id: s.id,
            name: s.name,
            requirementType: s.seminar_course_codes.includes(m.course_code)
              ? ('optional' as const)
              : m.course_type === 'compulsory'
                ? ('required' as const)
                : m.course_type === 'elective'
                  ? ('elective' as const)
                  : null,
          })),
        requirementType: specific
          ? null
          : m.course_type === 'compulsory'
            ? 'required'
            : ['elective', 'free_elective'].includes(m.course_type)
              ? 'elective'
              : 'optional',
        credits: m.credits_total,
        sourceReference: 'data/current/curricula/' + d.curriculum_id + '.json',
      });
    }
  }
  return result;
}
