import {
  validatePlan,
  type SemesterPlan,
  type PlanAttempt,
} from './semester-plan.rules.ts';
import type {
  TeachingDataset,
  TeachingProgram,
  TeachingEntry,
  TeachingSemester,
  TeachingCourse,
} from './teaching-plan.types.ts';

// Explicit mapping from the existing academic-profile registry to curriculum IDs.
const legacyMajorIds: Record<string, string> = {
  'information-security': 'an-toan-thong-tin',
  'data-science': 'khoa-hoc-du-lieu',
  'software-engineering': 'ky-thuat-phan-mem',
  'artificial-intelligence': 'tri-tue-nhan-tao',
  'information-technology': 'cong-nghe-thong-tin',
  'computer-engineering': 'ky-thuat-may-tinh',
  'computer-networks': 'mang-may-tinh-va-truyen-thong-du-lieu',
  multimedia: 'truyen-thong-da-phuong-tien',
  'e-commerce': 'thuong-mai-dien-tu',
  'information-systems': 'he-thong-thong-tin',
  'ic-design': 'thiet-ke-vi-mach',
  'computer-science': 'khoa-hoc-may-tinh',
};
export function previousTeachingSelection(
  dataset: TeachingDataset,
  profile: {
    referenceSelection?: { curriculumId: string; specializationId: string };
    academicSelection?: { majorId: string; specializationId: string };
    curriculumId: string | null;
    specializationId: string | null;
  },
) {
  const previous =
    profile.referenceSelection?.curriculumId ??
    profile.academicSelection?.majorId ??
    profile.curriculumId;
  const programId = previous && (legacyMajorIds[previous] ?? previous);
  if (!programId || !dataset.programs.some((p) => p.id === programId))
    return null;
  const branch =
    profile.referenceSelection?.specializationId ??
    profile.academicSelection?.specializationId ??
    profile.specializationId;
  return {
    programId,
    specializationId:
      programId === 'he-thong-thong-tin' &&
      ['is-management', 'is-healthcare'].includes(branch ?? '')
        ? branch!
        : '',
  };
}

export function validateTeachingDataset(dataset: TeachingDataset) {
  if (
    dataset.status !== 'READY_WITH_WARNINGS' ||
    dataset.programs.length !== 12 ||
    new Set(dataset.programs.map((p) => p.id)).size !== 12
  )
    throw Error('Dữ liệu kế hoạch giảng dạy không hợp lệ.');
  const ids = new Set<string>(),
    issues = new Set(dataset.issues.map((i) => i.id));
  for (const p of dataset.programs) {
    if (p.cohort !== null || !p.sourceId || !p.semesters.length)
      throw Error('Thiếu nguồn kế hoạch.');
    const branches = [...new Set(p.semesters.map((s) => s.specializationId))];
    if (
      p.id === 'he-thong-thong-tin' &&
      branches.join(',') !== ',is-management,is-healthcare'
    )
      throw Error('Nhánh chuyên ngành không hợp lệ.');
    if (p.id !== 'he-thong-thong-tin' && branches.some(Boolean)) throw Error('Ngành không có nhánh chuyên ngành trong nguồn.');
    if (p.id === 'mang-may-tinh-va-truyen-thong-du-lieu' && !p.sourceId.includes('2026-10-23')) throw Error('Phiên bản nguồn mạng máy tính không hợp lệ.');
    if (p.id === 'thiet-ke-vi-mach' && p.sourceId !== 'Pasted markdown(9).md') throw Error('Phiên bản nguồn thiết kế vi mạch không hợp lệ.');
    for (const branch of branches) {
      const numbers = p.semesters
        .filter((s) => s.specializationId === branch)
        .map((s) => s.number);
      if (p.id === 'he-thong-thong-tin' && numbers.join(',') !== (branch ? '4,5,6,7,8' : '1,2,3')) throw Error('Học kỳ chung hoặc chuyên ngành không đúng cấu trúc nguồn.');
      if (p.id !== 'he-thong-thong-tin' && numbers[0] !== 1) throw Error('Kế hoạch phải bắt đầu từ học kỳ nguồn đầu tiên.');
      if (
        numbers.some(
          (n, i) => n < 1 || n > 40 || (i > 0 && n !== numbers[i - 1]! + 1),
        )
      )
        throw Error('Thứ tự học kỳ không hợp lệ.');
    }
    for (const s of p.semesters) {
      if (s.reviewIssueIds.some((id) => !issues.has(id)))
        throw Error('Thiếu tham chiếu rà soát.');
      for (const e of s.entries) {
        if (
          ids.has(e.id) ||
          !e.originalRow ||
          !e.sourceLine ||
          !e.label ||
          ![
            'course',
            'special',
            'elective_slot',
            'choose_one',
            'graduation_choice',
          ].includes(e.type)
        )
          throw Error('Mục nguồn không hợp lệ.');
        ids.add(e.id);
        if (e.reviewIssueIds.some((id) => !issues.has(id)))
          throw Error('Thiếu tham chiếu rà soát của môn.');
        if (
          ['course', 'special'].includes(e.type) &&
          !/^[A-Z]+\d+$/.test(e.code ?? '')
        )
          throw Error('Mã môn nguồn không hợp lệ.');
        if (e.type === 'course' && !(e.credits! > 0))
          throw Error('Tín chỉ nguồn không hợp lệ.');
        if (
          ['choose_one', 'graduation_choice'].includes(e.type) &&
          !e.options.length
        )
          throw Error('Thiếu phương án lựa chọn.');
        if (
          e.options.some(
            (o) =>
              o.complete &&
              (!o.courses.length ||
                o.courses.some((c) => !c.code || !(c.credits! > 0))),
          )
        )
          throw Error('Phương án chưa đủ thông tin.');
      }
    }
  }
  return dataset;
}
export function resolveTeaching(
  dataset: TeachingDataset,
  programId: string,
  specializationId = '',
) {
  const program = dataset.programs.find((p) => p.id === programId);
  if (!program) throw Error('Ngành học không có kế hoạch giảng dạy.');
  const hasBranches = program.semesters.some((s) => s.specializationId);
  if (
    (hasBranches &&
      !['is-management', 'is-healthcare'].includes(specializationId)) ||
    (!hasBranches && specializationId)
  )
    throw Error('Hãy chọn chuyên ngành trước khi tạo kế hoạch.');
  return {
    program,
    semesters: program.semesters.filter(
      (s) => !s.specializationId || s.specializationId === specializationId,
    ),
  };
}
export function teachingAttempt(
  dataset: TeachingDataset,
  p: TeachingProgram,
  s: TeachingSemester,
  e: TeachingEntry,
  course?: TeachingCourse,
): PlanAttempt {
  const c = course ?? {
    code: e.code!,
    label: e.label,
    credits: e.credits,
    theory: e.theory,
    practice: e.practice,
  };
  const special = e.type === 'special';
  if (!c.code || (!special && !(c.credits! > 0)))
    throw Error('Chưa đủ mã môn hoặc tín chỉ để thêm.');
  const split =
    c.theory !== null &&
    c.practice !== null &&
    c.theory + c.practice === c.credits;
  return {
    id: crypto.randomUUID(),
    semester: s.number,
    courseCode: c.code,
    courseName: c.label,
    credits: c.credits ?? 0,
    lectureCredits: split ? c.theory : null,
    practiceCredits: split ? c.practice : null,
    actual: null,
    expected: null,
    kind: special ? 'conditional' : 'numeric',
    result: 'unknown',
    attemptType: 'initial',
    catalogCode: c.code,
    programId: p.id,
    teachingOrigin: {
      entryId: e.id,
      version: dataset.version,
      sourceId: p.sourceId,
      semester: s.number,
      code: c.code,
      label: c.label,
      credits: c.credits,
      special,
    },
  };
}
export function previewTeaching(
  dataset: TeachingDataset,
  plan: SemesterPlan,
  programId: string,
  specializationId = '',
) {
  const { program, semesters } = resolveTeaching(
    dataset,
    programId,
    specializationId,
  );
  const codes = new Set(
    plan.attempts.map((a) =>
      (a.catalogCode ?? a.courseCode).trim().toUpperCase(),
    ),
  );
  const entries = semesters.flatMap((s) =>
    s.entries
      .filter((e) => e.autoGenerate && !codes.has(e.code!))
      .map((e) => ({ semester: s, entry: e })),
  );
  return { program, semesters, entries, preserved: plan.attempts.length };
}
export function applyTeaching(
  dataset: TeachingDataset,
  plan: SemesterPlan,
  programId: string,
  specializationId = '',
): SemesterPlan {
  const preview = previewTeaching(dataset, plan, programId, specializationId);
  if (
    plan.teaching?.programId === programId &&
    plan.teaching.specializationId === specializationId &&
    plan.teaching.version === dataset.version
  )
    return plan;
  const codes = new Set(
    plan.attempts.map((a) =>
      (a.catalogCode ?? a.courseCode).trim().toUpperCase(),
    ),
  );
  const added: PlanAttempt[] = [];
  for (const { semester, entry } of preview.entries) {
    if (!codes.has(entry.code!)) {
      added.push(teachingAttempt(dataset, preview.program, semester, entry));
      codes.add(entry.code!);
    }
  }
  const count = Math.max(...preview.semesters.map((s) => s.number));
  return validatePlan({
    ...plan,
    semesterCount:
      plan.attempts.length || plan.target !== null || plan.semesterCount !== 8
        ? Math.max(plan.semesterCount, count)
        : count,
    attempts: [...plan.attempts, ...added],
    teaching: {
      programId,
      specializationId,
      version: dataset.version,
      choices: plan.teaching?.choices ?? {},
    },
  });
}
export function chooseTeachingOption(
  dataset: TeachingDataset,
  plan: SemesterPlan,
  entryId: string,
  optionId: string,
): SemesterPlan {
  if (!plan.teaching) throw Error('Chưa chọn ngành học.');
  const { program, semesters } = resolveTeaching(
    dataset,
    plan.teaching.programId,
    plan.teaching.specializationId,
  );
  const s = semesters.find((s) => s.entries.some((e) => e.id === entryId)),
    e = s?.entries.find((e) => e.id === entryId);
  const option = e?.options.find((o) => o.id === optionId);
  if (!s || !e || !option?.complete)
    throw Error('Phương án còn thiếu thông tin; cần đối chiếu nguồn.');
  if (
    plan.teaching.choices[entryId]?.some((id) =>
      plan.attempts.some((a) => a.id === id),
    )
  )
    throw Error(
      'Đã chọn phương án. Hãy chỉnh sửa các môn đã chọn trong kế hoạch.',
    );
  const added = option.courses.map((c) =>
    teachingAttempt(dataset, program, s, e, c),
  );
  const codes = new Set(
    plan.attempts.map((a) => (a.catalogCode ?? a.courseCode).toUpperCase()),
  );
  if (added.some((a) => codes.has(a.courseCode)))
    throw Error(
      'Môn của phương án đã có trong kế hoạch; hãy đối chiếu trước khi chọn.',
    );
  return validatePlan({
    ...plan,
    attempts: [...plan.attempts, ...added],
    teaching: {
      ...plan.teaching,
      choices: { ...plan.teaching.choices, [entryId]: added.map((a) => a.id) },
    },
  });
}
export function assignTeachingSlot(
  dataset: TeachingDataset,
  plan: SemesterPlan,
  entryId: string,
  attemptId: string,
): SemesterPlan {
  if (!plan.teaching) throw Error('Chưa chọn ngành học.');
  const { semesters } = resolveTeaching(
    dataset,
    plan.teaching.programId,
    plan.teaching.specializationId,
  );
  const source = semesters.find((s) =>
    s.entries.some((e) => e.id === entryId && e.type === 'elective_slot'),
  );
  const attempt = plan.attempts.find(
    (a) =>
      a.id === attemptId &&
      a.semester === source?.number &&
      a.kind === 'numeric',
  );
  if (!source || (attemptId && !attempt))
    throw Error('Chọn môn đã có trong học kỳ để tự đối chiếu yêu cầu.');
  if (
    attemptId &&
    Object.entries(plan.teaching.choices).some(
      ([key, ids]) => key !== entryId && ids.includes(attemptId),
    )
  )
    throw Error('Môn đã được gắn với một lựa chọn khác.');
  return validatePlan({
    ...plan,
    teaching: {
      ...plan.teaching,
      choices: {
        ...plan.teaching.choices,
        [entryId]: attemptId ? [attemptId] : [],
      },
    },
  });
}
