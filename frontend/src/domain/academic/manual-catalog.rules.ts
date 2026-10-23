import {
  normalizeCourseText,
  type CatalogDataset,
} from '../course-catalog/catalog.rules.ts';
import type { TeachingDataset } from './teaching-plan.types.ts';
import type { NormalizedCurriculum } from '../curricula/curriculum.rules.ts';
import type { PlanAttempt } from './semester-plan.rules.ts';

export interface AcademicCatalogCourse {
  code: string;
  name: string;
  aliases: string[];
  nameConflict: boolean;
  credits: number | null;
  creditValues: number[];
  special: boolean;
  sources: string[];
  searchText: string;
}
export function buildAcademicCatalog(
  catalog: CatalogDataset,
  teaching: TeachingDataset,
  curricula: NormalizedCurriculum[],
): AcademicCatalogCourse[] {
  const byCode = new Map<string, AcademicCatalogCourse>();
  function add(
    code: string,
    name: string,
    credits: number | null,
    source: string,
  ) {
    code = code.trim().toUpperCase();
    if (!/^[A-Z]+\d+$/.test(code) || !name.trim()) return;
    let row = byCode.get(code);
    if (!row) {
      row = {
        code,
        name,
        aliases: [],
        nameConflict: false,
        credits,
        creditValues: [],
        special: ['ME001', 'PE231', 'PE232'].includes(code),
        sources: [],
        searchText: '',
      };
      byCode.set(code, row);
    }
    if (!row.aliases.includes(name)) row.aliases.push(name);
    if (
      credits !== null &&
      Number.isFinite(credits) &&
      !row.creditValues.includes(credits)
    )
      row.creditValues.push(credits);
    if (!row.sources.includes(source)) row.sources.push(source);
  }
  // Canonical existing catalog names/credits have precedence; conflicts remain explicit.
  for (const c of catalog.courses) {
    add(c.code, c.name, c.credits, 'catalog');
    for (const classification of c.classifications)
      if (classification.credits !== undefined)
        add(c.code, c.name, classification.credits, 'catalog');
  }
  for (const p of teaching.programs)
    for (const s of p.semesters)
      for (const e of s.entries) {
        if (e.code) add(e.code, e.label, e.credits, `teaching:${p.id}`);
        for (const o of e.options)
          for (const c of o.courses)
            add(c.code, c.label, c.credits, `teaching:${p.id}`);
      }
  for (const p of curricula)
    for (const c of p.course_memberships)
      add(
        c.course_code,
        c.course_name,
        c.credits_total,
        `reference:${p.curriculum_id}`,
      );
  return [...byCode.values()]
    .map((c) => ({
      ...c,
      creditValues: c.creditValues.sort((a, b) => a - b),
      searchText: normalizeCourseText([c.code, ...c.aliases].join(' ')),
      nameConflict: new Set(c.aliases.map(normalizeCourseText)).size > 1,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}
export function searchAcademicCatalog(
  courses: AcademicCatalogCourse[],
  query: string,
) {
  const q = normalizeCourseText(query),
    compact = q.replace(/\s+/g, '');
  const rank = (code: string) =>
    code.toLowerCase() === compact
      ? 0
      : code.toLowerCase().startsWith(compact)
        ? 1
        : 2;
  return courses
    .filter(
      (c) =>
        !q ||
        c.searchText.includes(q) ||
        normalizeCourseText(c.code).includes(compact),
    )
    .sort(
      (a, b) => rank(a.code) - rank(b.code) || a.code.localeCompare(b.code),
    );
}
export function catalogAttempt(
  course: AcademicCatalogCourse,
  semester: number,
  selectedCredits?: number,
): PlanAttempt {
  const credits = course.special
    ? (course.credits ?? 0)
    : (selectedCredits ??
      (course.creditValues.length === 1 ? course.creditValues[0] : undefined));
  if (credits === undefined || (!course.special && credits <= 0))
    throw Error('Hãy đối chiếu và chọn tín chỉ của môn trước khi thêm.');
  return {
    id: crypto.randomUUID(),
    courseCode: course.code,
    courseName: course.name,
    semester,
    credits,
    lectureCredits: null,
    practiceCredits: null,
    actual: null,
    expected: null,
    kind: course.special ? 'conditional' : 'numeric',
    result: 'unknown',
    attemptType: 'initial',
    catalogCode: course.code,
    programId: null,
  };
}
