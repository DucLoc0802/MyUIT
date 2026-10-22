// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
export interface ProfileSelection {
  universityId: string;
  majorId: string;
  admissionYear: number;
  trainingModeId: string;
  specializationId: string;
  programId: string;
  currentSemesterId: string;
}
export interface AcademicRegistry {
  version: 1;
  university: { id: string; name: string };
  trainingModes: { id: string; name: string }[];
  majors: {
    id: string;
    name: string;
    verifiedCohorts: number[];
    sourceReference: string;
  }[];
  specializations: {
    id: string;
    name: string;
    majorId: string;
    admissionYears: number[];
    sourceReference: string;
  }[];
  programs: {
    id: string;
    universityId: string;
    majorId: string;
    admissionYear: number;
    trainingModeId: string;
    specializationId: string | null;
    label: string;
    curriculumVersion: string;
    coverage: string;
    creditRequirements: string[];
    sourceReference: string;
  }[];
}
export function semesterOptions(admissionYear: number, today: string) {
  const year = Number(today.slice(0, 4));
  const monthDay = today.slice(5);
  // Documented fallback only; these boundaries do not certify UIT semester dates.
  const start = year === 2026 ? '09-07' : '09-01';
  const academicStartYear = monthDay >= start ? year : year - 1;
  const activeYear = academicStartYear - admissionYear + 1;
  const activeTerm = monthDay >= start || monthDay < '02-01' ? 1 : 2;
  const options: {
    id: string;
    label: string;
    eligible: boolean;
    state: 'past' | 'estimated-current' | 'upcoming';
  }[] = [];
  for (let y = 1; y <= Math.max(0, activeYear); y++)
    for (let term = 1; term <= 2; term++) {
      const current = y === activeYear && term === activeTerm;
      const upcoming = y === activeYear && term > activeTerm;
      options.push({
        id: `year-${y}-term-${term}`,
        label: `Kỳ ${term} – Năm ${y}${upcoming ? ' (sắp tới, ước tính)' : current ? ' (ước tính hiện tại)' : ''}`,
        eligible: !upcoming,
        state: upcoming ? 'upcoming' : current ? 'estimated-current' : 'past',
      });
    }
  return {
    options,
    estimated: true as const,
    activeYear: Math.max(0, activeYear),
    note: 'Mốc học kỳ dùng quy ước ước tính: năm học bắt đầu tháng 9, kỳ 2 từ tháng 2; riêng mốc HK1 2026–2027 đối chiếu ngày 07/09/2026. Chưa xác minh đầy đủ lịch học kỳ; không tự xác nhận học kỳ đã hoàn thành.',
  };
}
export function matchingPrograms<
  P extends Omit<AcademicRegistry['programs'][number], 'sourceReference'>,
>(registry: { programs: P[] }, selection: ProfileSelection) {
  return registry.programs.filter(
    (p) =>
      p.universityId === selection.universityId &&
      p.majorId === selection.majorId &&
      p.admissionYear === selection.admissionYear &&
      p.trainingModeId === selection.trainingModeId &&
      (p.specializationId ?? '') === selection.specializationId,
  );
}
export function profileObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
export function selectionFromProfile(
  value: unknown,
  registry: AcademicRegistry,
  today: string,
): ProfileSelection {
  const p = profileObject(value);
  const normal = (v: unknown) =>
    typeof v === 'string'
      ? v.normalize('NFC').trim().toLocaleLowerCase('vi')
      : '';
  const major = registry.majors.find(
    (m) => m.id === p.majorId || normal(m.name) === normal(p.major),
  );
  const validUniversity =
    p.universityId === 'uit' ||
    [
      'uit',
      normal(registry.university.name),
      'trường đại học công nghệ thông tin',
      'trường đại học công nghệ thông tin - đhqg-hcm',
    ].includes(normal(p.university));
  const year = Number.isInteger(p.admissionYear)
    ? Number(p.admissionYear)
    : Number(today.slice(0, 4));
  const specials = registry.specializations.filter(
    (s) => s.majorId === major?.id && s.admissionYears.includes(year),
  );
  return {
    universityId: p.university === undefined || validUniversity ? 'uit' : '',
    majorId: major?.id ?? '',
    admissionYear: year,
    trainingModeId:
      p.version === 2 && p.trainingModeId !== 'regular' ? '' : 'regular',
    specializationId: specials.some((s) => s.id === p.specializationId)
      ? String(p.specializationId)
      : '',
    programId:
      p.version === 2 && typeof p.programId === 'string' ? p.programId : '',
    currentSemesterId:
      typeof p.currentSemesterId === 'string' &&
      semesterOptions(year, today).options.some(
        (o) => o.id === p.currentSemesterId && o.eligible,
      )
        ? p.currentSemesterId
        : '',
  };
}
export function validateSelection(
  selection: ProfileSelection,
  registry: AcademicRegistry,
  today: string,
  previous: unknown,
) {
  const p = profileObject(previous),
    year = Number(today.slice(0, 4));
  if (
    selection.universityId !== registry.university.id ||
    selection.trainingModeId !== 'regular' ||
    !registry.majors.some((m) => m.id === selection.majorId)
  )
    throw new Error('Vui lòng chọn trường, ngành và hệ đào tạo được hỗ trợ.');
  if (
    !Number.isInteger(selection.admissionYear) ||
    selection.admissionYear > year ||
    (selection.admissionYear < 2021 &&
      !(
        selection.admissionYear >= 1950 &&
        p.admissionYear === selection.admissionYear
      ))
  )
    throw new Error(
      'Năm nhập học phải từ 2021 đến năm hiện tại; chỉ giữ năm cũ nếu đã có trong hồ sơ.',
    );
  if (
    selection.specializationId &&
    !registry.specializations.some(
      (s) =>
        s.id === selection.specializationId &&
        s.majorId === selection.majorId &&
        s.admissionYears.includes(selection.admissionYear),
    )
  )
    throw new Error(
      'Chuyên ngành không phù hợp với ngành hoặc khóa tuyển sinh.',
    );
  if (
    selection.currentSemesterId &&
    !semesterOptions(selection.admissionYear, today).options.some(
      (o) => o.id === selection.currentSemesterId && o.eligible,
    )
  )
    throw new Error(
      'Học kỳ hiện tại không phù hợp với năm nhập học và ngày đang xét.',
    );
  const matches = matchingPrograms(registry, selection);
  if (selection.programId && !matches.some((p) => p.id === selection.programId))
    throw new Error(
      'Chương trình không phù hợp với trường, ngành, chuyên ngành, hệ đào tạo hoặc khóa.',
    );
  if (matches.length > 1 && !selection.programId)
    throw new Error(
      'Có nhiều chương trình phù hợp. Vui lòng chọn phiên bản áp dụng.',
    );
  return (
    matches.find((p) => p.id === selection.programId) ??
    (matches.length === 1 ? matches[0]! : null)
  );
}
export function curriculumIdentity(value: unknown) {
  const p = profileObject(value);
  return JSON.stringify(
    [
      'universityId',
      'majorId',
      'specializationId',
      'trainingModeId',
      'admissionYear',
      'programId',
    ].map((k) => p[k] ?? ''),
  );
}
export interface AcademicOptions {
  university: AcademicRegistry['university'];
  trainingModes: AcademicRegistry['trainingModes'];
  majors: Omit<AcademicRegistry['majors'][number], 'sourceReference'>[];
  specializations: Omit<
    AcademicRegistry['specializations'][number],
    'sourceReference'
  >[];
  programs: Omit<AcademicRegistry['programs'][number], 'sourceReference'>[];
  today: string;
  timezone: string;
  admissionYears: number[];
}
