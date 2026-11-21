import { annotateSections, selectionValidation } from '../timetable/section-groups.ts';
import type { PlannerSection, SavedPlan } from './registration-planner.ts';

// One selectable registration group per course, as required by the shared rules.
// Only saved draft references participate; the source catalog supplies validation.
export function confirmationOptions(
  catalog: PlannerSection[],
  plan: SavedPlan,
) {
  const all = annotateSections(catalog);
  const courses = new Map<string, typeof plan.sections>();
  for (const snapshot of plan.sections) {
    const section = all.find((s) => s.code === snapshot.code);
    const key =
      section?.courseCode ?? `missing:${snapshot.code ?? snapshot.id}`;
    courses.set(key, [...(courses.get(key) ?? []), snapshot]);
  }
  return [...courses].map(([id, snapshots]) => {
    const codes = snapshots.flatMap((s) => (s.code ? [s.code] : []));
    const validation = selectionValidation(all, codes);
    const sections = codes.map((code) => all.find((s) => s.code === code));
    const issues = [
      ...new Set([
        ...validation.issues.map((i) => i.message),
        ...sections.flatMap((s) =>
          s?.scheduleStatus === 'needs_review'
            ? s.issues.length
              ? s.issues
              : ['Lịch lớp cần đối chiếu nguồn.']
            : [],
        ),
        ...(codes.length !== snapshots.length
          ? ['Thiếu mã lớp trong phương án.']
          : []),
      ]),
    ];
    return {
      id,
      name: sections.find(Boolean)?.name ?? 'Lớp cần kiểm tra nguồn',
      codes,
      sections: codes.map((code, index) => ({
        code,
        component: sections[index]?.component,
        format: sections[index]?.format,
      })),
      issues,
      valid: !issues.length && !!codes.length,
      recorded:
        !!codes.length &&
        codes.every((code) => plan.registeredCodes?.includes(code)),
    };
  });
}
