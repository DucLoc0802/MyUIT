// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
import {
  selectedCourses,
  memberType,
  specializationsFor,
  type NormalizedCurriculum,
} from './curriculum.rules.ts';
const evidence = (v: unknown) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const s = v as Record<string, unknown>;
  return {
    document: String(s.file ?? '')
      .split(/[\\/]/)
      .pop(),
    lineStart: s.line_start ?? null,
    lineEnd: s.line_end ?? s.line_start ?? null,
    excerpt: s.raw_text ?? null,
  };
};
export function publicCurriculum(
  d: NormalizedCurriculum,
  versionId: string,
  specializationId = '',
) {
  const specializations = specializationsFor(d);
  const groups = d.knowledge_groups.filter((g) =>
    g.specialization_id
      ? g.specialization_id === specializationId
      : !specializations.some(
          (s) => s.id === g.group_id && s.id !== specializationId,
        ),
  );
  return {
    id: d.curriculum_id,
    versionId,
    name: d.program.name,
    cohort: null,
    curriculumVersion: null,
    verificationStatus: 'needs_review',
    declaredCredits: d.totals.declared_program_total,
    specializations: specializations.map((s) => ({
      ...s,
      source: evidence(s.source),
    })),
    groups: groups.map((g) => ({
      id: g.group_id,
      parentId: g.parent_group_id,
      name: g.name,
      credits: g.declared_credits,
      kind: g.structural_kind,
      source: evidence(g.source),
    })),
    courses: selectedCourses(d, specializationId).map((m) => ({
      code: m.course_code,
      name: m.course_name,
      credits: m.credits_total,
      theory: m.credits_theory,
      practice: m.credits_practice,
      type: memberType(m, specializationId),
      groupIds: m.group_ids.filter((id) =>
        groups.some((g) => g.group_id === id),
      ),
      sources: m.occurrences.map((o) => evidence(o.source)),
    })),
    requirements: d.requirements
      .filter(
        (r) => !r.specialization_id || r.specialization_id === specializationId,
      )
      .map((r) => ({
        id: String(r.requirement_id),
        type: String(r.requirement_type),
        groupId: r.scope_group_id ?? null,
        minimumCredits: r.minimum_credits ?? null,
        description: r.description ?? null,
        verificationStatus: r.verification_status ?? 'needs_review',
        eligibilityPolicy: r.eligibility_policy ?? null,
        detail: r.detail ?? null,
        options: Array.isArray(r.options)
          ? r.options
              .map((o: { course_code?: string }) => o.course_code)
              .filter(Boolean)
          : [],
        eligibleCourseCodes: r.eligible_course_codes ?? null,
        pathwayIds: r.pathway_ids ?? null,
        creditsRequired: r.credits_required ?? null,
        creditCounting: r.credit_counting ?? null,
        source: evidence(r.source),
      })),
    pathways: d.graduation_pathways.pathways.map((p) => ({
      ...p,
      choose_courses: p.choose_courses
        ? {
            ...p.choose_courses,
            eligible_course_codes: p.choose_courses.eligible_by_specialization
              ? (p.choose_courses.eligible_by_specialization[
                  specializationId
                ] ?? [])
              : p.choose_courses.eligible_course_codes,
          }
        : null,
      source: evidence(p.source),
    })),
    companions: d.graduation_pathways.mandatory_companions,
    issues: d.issues
      .filter((i) => i.resolution_status === 'needs_human_verification')
      .map((i) => ({
        id: i.issue_id,
        title: i.title,
        description: i.description,
      })),
    graduationEligibility: 'unverified',
  };
}
export type CurriculumDetail = ReturnType<typeof publicCurriculum>;
