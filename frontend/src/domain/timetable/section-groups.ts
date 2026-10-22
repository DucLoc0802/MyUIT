// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
// Pure shared rules: safe to import in browser code; no Nest, Prisma or workbook runtime imports.
export interface GroupSection {
  code: string;
  courseCode: string;
  format: string;
  theoryCode: string;
  credits: string;
  raw?: Record<string, string>;
}

export interface GroupMetadata {
  component: 'lecture' | 'practice' | 'other';
  parentClassCode: string | null;
  practiceRequired: boolean;
  pairingIssues: string[];
}
export interface SectionIssue {
  kind:
    | 'source'
    | 'missing_theory'
    | 'missing_practice'
    | 'mismatch'
    | 'duplicate_component';
  code: string;
  relatedCodes: string[];
  message: string;
}
// Anchored source grammar: R11/R110 are separate groups; optional TTNT/ANTT-style track tokens are part of the parent.
export function parseClassCode(code: string, courseCode: string) {
  const match =
    /^([A-Z][A-Z0-9]*)\.([A-Z][0-9]+(?:\.[A-Z][A-Z0-9]*)?)(?:\.([1-9][0-9]*))?$/.exec(
      code,
    );
  if (!match || match[1] !== courseCode) return null;
  return {
    parentClassCode: `${match[1]}.${match[2]}`,
    practiceSuffix: match[3] ?? null,
  };
}
export function annotateSections<T extends GroupSection>(sections: T[]) {
  const result = sections.map((s): T & GroupMetadata => {
    // Project/thesis/internship rows occur on both sheets. Their sheet flag alone
    // does not establish an associated LT/TH pair or a missing parent lecture.
    const component = ['ĐA', 'TTTN', 'KLTN'].includes(s.format)
      ? 'other'
      : ['HT1', 'HT2', 'TH'].includes(s.format) || s.raw?.THUCHANH === '1'
        ? 'practice'
        : s.format === 'LT'
          ? 'lecture'
          : 'other';
    const parsed = parseClassCode(s.code, s.courseCode);
    const pairingIssues: string[] = [];
    if (component !== 'other') {
      if (!parsed || (component === 'practice') !== !!parsed.practiceSuffix)
        pairingIssues.push(
          `Mã lớp ${s.code} chưa có cấu trúc LT/TH được hỗ trợ; cần đối chiếu nguồn.`,
        );
      if (
        component === 'practice' &&
        s.theoryCode &&
        s.theoryCode !== parsed?.parentClassCode
      )
        pairingIssues.push(
          `Liên kết LT ${s.theoryCode} của ${s.code} khác mã nhóm ${parsed?.parentClassCode ?? 'chưa xác định'}.`,
        );
    }
    return {
      ...s,
      component,
      parentClassCode: parsed?.parentClassCode ?? null,
      practiceRequired: false,
      pairingIssues,
    };
  });
  const byCode = new Map(result.map((s) => [s.code, s]));
  const practiceCourses = new Set<string>();
  for (const s of result.filter((s) => s.component === 'practice')) {
    const lecture = s.parentClassCode
      ? byCode.get(s.parentClassCode)
      : undefined;
    if (
      !lecture ||
      lecture.component !== 'lecture' ||
      lecture.courseCode !== s.courseCode
    )
      s.pairingIssues.push(
        `Chưa tìm thấy lớp LT ${s.parentClassCode ?? (s.theoryCode || s.code)} cùng mã môn trong tệp.`,
      );
    else practiceCourses.add(s.courseCode);
  }
  for (const s of result)
    s.practiceRequired =
      s.component === 'lecture' && practiceCourses.has(s.courseCode);
  return result;
}
export function selectionValidation<T extends GroupSection>(
  catalog: T[],
  codes: string[],
) {
  const all = annotateSections(catalog);
  const chosen = all.filter((s) => codes.includes(s.code));
  const issues: SectionIssue[] = [];
  for (const code of new Set(codes)) {
    if (!all.some((s) => s.code === code))
      issues.push({
        kind: 'source',
        code,
        relatedCodes: [],
        message: `Mã lớp ${code} không có trong danh mục nguồn.`,
      });
    if (codes.filter((c) => c === code).length > 1)
      issues.push({
        kind: 'duplicate_component',
        code,
        relatedCodes: [code],
        message: `Mã lớp ${code} bị chọn lặp.`,
      });
  }
  for (const s of chosen) {
    for (const message of s.pairingIssues)
      issues.push({ kind: 'source', code: s.code, relatedCodes: [], message });
    const lectures = chosen.filter(
      (t) => t.component === 'lecture' && t.courseCode === s.courseCode,
    );
    if (
      s.component === 'practice' &&
      s.parentClassCode &&
      !lectures.some((t) => t.code === s.parentClassCode)
    ) {
      const other = lectures[0];
      issues.push({
        kind: other ? 'mismatch' : 'missing_theory',
        code: s.code,
        relatedCodes: other ? [other.code] : [s.parentClassCode],
        message: other
          ? `Lớp thực hành ${s.code} không thuộc nhóm lý thuyết ${other.code}.`
          : `Lớp thực hành ${s.code} cần lớp lý thuyết ${s.parentClassCode} cùng mã môn.`,
      });
    }
    if (
      s.practiceRequired &&
      !chosen.some(
        (p) =>
          p.component === 'practice' &&
          !p.pairingIssues.length &&
          p.courseCode === s.courseCode &&
          p.parentClassCode === s.code,
      )
    )
      issues.push({
        kind: 'missing_practice',
        code: s.code,
        relatedCodes: all
          .filter(
            (p) =>
              p.component === 'practice' &&
              p.courseCode === s.courseCode &&
              p.parentClassCode === s.code &&
              !p.pairingIssues.length,
          )
          .map((p) => p.code),
        message: `Bạn đang chọn lớp lý thuyết ${s.code}. Vui lòng chọn một lớp thực hành thuộc nhóm ${s.code}.`,
      });
  }
  for (const courseCode of new Set(chosen.map((s) => s.courseCode))) {
    for (const component of ['lecture', 'practice'] as const) {
      const rows = chosen.filter(
        (s) => s.courseCode === courseCode && s.component === component,
      );
      if (rows.length > 1)
        issues.push({
          kind: 'duplicate_component',
          code: rows[0]!.code,
          relatedCodes: rows.map((s) => s.code),
          message: `Môn ${courseCode} chỉ chọn một lớp ${component === 'lecture' ? 'lý thuyết' : 'thực hành'} trong phương án.`,
        });
    }
  }
  const courses = [...new Set(chosen.map((s) => s.courseCode))].map(
    (courseCode) => {
      const rows = chosen.filter((s) => s.courseCode === courseCode);
      const componentCourse = all.some(
        (s) => s.courseCode === courseCode && s.component === 'practice',
      );
      const values = [
        ...new Set(rows.map((s) => s.credits.trim()).filter(Boolean)),
      ];
      const numeric =
        values.length === 1 &&
        Number.isFinite(Number(values[0])) &&
        Number(values[0]) >= 0;
      // SOTC is a row value; this workbook supplies no verified combined LT/TH total.
      const credits = !componentCourse && numeric ? Number(values[0]) : null;
      return {
        courseCode,
        credits,
        components: rows.map((s) => ({
          code: s.code,
          component: s.component,
          sourceCredits: s.credits,
        })),
      };
    },
  );
  return {
    valid: issues.length === 0,
    issues,
    creditSummary: {
      knownCredits: courses.reduce((sum, c) => sum + (c.credits ?? 0), 0),
      complete: courses.every((c) => c.credits !== null),
      courses,
    },
  };
}
