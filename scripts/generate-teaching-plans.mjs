import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Development-only conversion. Never parse Markdown in the browser.
const root = new URL('../', import.meta.url);
const read = (name) =>
  readFileSync(
    new URL(`scripts/teaching-plan-sources/${name}.md`, root),
    'utf8',
  );
const readable = read('readable'),
  review = read('review');
const ids = [
  'an-toan-thong-tin',
  'khoa-hoc-du-lieu',
  'ky-thuat-phan-mem',
  'tri-tue-nhan-tao',
  'cong-nghe-thong-tin',
  'ky-thuat-may-tinh',
  'mang-may-tinh-va-truyen-thong-du-lieu',
  'truyen-thong-da-phuong-tien',
  'thuong-mai-dien-tu',
  'he-thong-thong-tin',
  'thiet-ke-vi-mach',
  'khoa-hoc-may-tinh',
];
const names = [
  'An toàn thông tin',
  'Khoa học dữ liệu',
  'Kỹ thuật phần mềm',
  'Trí tuệ nhân tạo',
  'Công nghệ thông tin',
  'Kỹ thuật máy tính',
  'Mạng máy tính và truyền thông dữ liệu',
  'Truyền thông đa phương tiện',
  'Thương mại điện tử',
  'Hệ thống thông tin',
  'Thiết kế vi mạch',
  'Khoa học máy tính',
];
const numeric = (s) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : null);
const clean = (s) => s.replace(/\*/g, '').trim();
const issues = review
  .split(/\r?\n/)
  .filter((l) => l.startsWith('| DQ-'))
  .map((line) => {
    const c = line
      .split('|')
      .slice(1, -1)
      .map((v) => v.trim());
    return {
      id: c[0],
      programId: ids[names.indexOf(c[1])],
      semester: numeric(c[2]),
      original: c[3],
      description: c[4],
      severity: c[5],
    };
  });
const programs = [];
let program, semester;
for (const [index, line] of readable.split(/\r?\n/).entries()) {
  if (line.startsWith('## ')) {
    const name = line.slice(3).trim(),
      id = ids[names.indexOf(name)];
    if (!id) throw Error(`Unmapped program: ${name}`);
    program = {
      id,
      name,
      cohort: null,
      status: 'READY_WITH_WARNINGS',
      sourceId: '',
      notes: [],
      semesters: [],
    };
    programs.push(program);
    semester = undefined;
  } else if (line.startsWith('**Nguồn sử dụng:**')) {
    program.sourceId = line
      .split('**Nguồn sử dụng:** ')[1]
      .split('. **Khóa')[0];
  } else if (line.startsWith('### Học kỳ ')) {
    const m = line.match(/^### Học kỳ (\d+)(?: \((.+)\))?$/);
    if (!m) throw Error(`Invalid semester at ${index + 1}`);
    const specializationId =
      !m[2] || m[2] === 'Chung'
        ? ''
        : m[2] === 'Hệ thống thông tin quản lý'
          ? 'is-management'
          : m[2] === 'Hệ thống thông tin y tế'
            ? 'is-healthcare'
            : null;
    if (specializationId === null) throw Error(`Unknown branch: ${m[2]}`);
    semester = {
      number: Number(m[1]),
      specializationId,
      entries: [],
      statedTotalCredits: null,
      reconciliation: '',
      notes: [],
      reviewIssueIds: [],
    };
    program.semesters.push(semester);
  } else if (
    line.startsWith('| ') &&
    semester &&
    !line.startsWith('| Mã môn') &&
    !line.startsWith('| ---')
  ) {
    const c = line
      .split('|')
      .slice(1, -1)
      .map((v) => v.trim());
    if (c.length !== 6) throw Error(`Invalid row at ${index + 1}`);
    const type = c[1].includes('Nhóm lựa chọn tốt nghiệp')
      ? 'graduation_choice'
      : c[1].includes('Nhóm lựa chọn')
        ? 'choose_one'
        : c[5].includes('Vị trí tự chọn')
          ? 'elective_slot'
          : c[5] === 'Tính riêng' || numeric(c[2]) === null
            ? 'special'
            : 'course';
    semester.entries.push({
      id: `${program.id}:${semester.specializationId || 'common'}:${semester.number}:${semester.entries.length + 1}`,
      type,
      code: c[0] === '—' || c[0].includes('*') ? null : c[0],
      label: clean(c[1]),
      credits: numeric(c[2]),
      theory: numeric(c[3]),
      practice: numeric(c[4]),
      requirement: c[5],
      sourceLine: index + 1,
      originalRow: line,
      options: [],
    });
  } else if (line.startsWith('**Tùy chọn:**')) {
    const group = semester.entries.findLast((e) => e.type === 'choose_one');
    group.options = line
      .slice('**Tùy chọn:**'.length)
      .trim()
      .split(' / ')
      .map((s, i) => {
        const m = s.match(/^([A-Z]+\d+) (.+)$/);
        if (!m) throw Error(`Invalid alternative: ${s}`);
        return {
          id: String(i + 1),
          label: s,
          complete: true,
          courses: [
            {
              code: m[1],
              label: m[2],
              credits: group.credits,
              theory: group.theory,
              practice: group.practice,
            },
          ],
        };
      });
  } else if (line.startsWith('- Phương án ')) {
    const group = semester.entries.findLast(
      (e) => e.type === 'graduation_choice',
    );
    const label = line.replace(/^- Phương án \d+: /, '');
    // Only explicit CODE Name (N TC) components are actionable; keep all raw text.
    const courses = [
      ...label.matchAll(/\b([A-Z]{2,}\d+) ([^,]+?) \((\d+(?:\.\d+)?) TC\)/g),
    ].map((m) => ({
      code: m[1],
      label: m[2],
      credits: Number(m[3]),
      theory: null,
      practice: null,
    }));
    const total = numeric(
      label.match(/\[TC theo thành phần: (.+)\]/)?.[1] ?? '',
    );
    const componentText = label.split(' — ')[1]?.split(' [TC theo')[0];
    const complete =
      courses.length > 0 &&
      total !== null &&
      courses.reduce((s, c) => s + c.credits, 0) === total &&
      componentText?.split(', ').length === courses.length;
    group.options.push({
      id: String(group.options.length + 1),
      label,
      complete: !!complete,
      courses,
    });
  } else if (line.startsWith('**Tổng nguồn:**')) {
    semester.statedTotalCredits = numeric(
      line.match(/\*\*Tổng nguồn:\*\* (.+?) TC/)?.[1] ?? '',
    );
    semester.reconciliation = line;
  } else if (line.startsWith('**Vấn đề cần kiểm tra:**')) {
    semester.reviewIssueIds.push(...line.match(/DQ-\d+/g));
  } else if (line.includes('**Ghi chú:**')) {
    (semester?.notes ?? program?.notes)?.push(line);
  }
}
for (const p of programs) {
  for (const s of p.semesters) {
    s.reviewIssueIds = [
      ...new Set([
        ...s.reviewIssueIds,
        ...issues
          .filter((i) => i.programId === p.id && i.semester === s.number)
          .map((i) => i.id),
      ]),
    ];
    for (const e of s.entries) {
      // Block disputed elective classification and the unusually large EC list.
      e.autoGenerate =
        ['course', 'special'].includes(e.type) &&
        e.requirement !== 'elective' &&
        !(p.id === 'thuong-mai-dien-tu' && s.number === 7);
      e.reviewIssueIds = s.reviewIssueIds;
      e.labelNeedsReview =
        /^(PET|IEL|ENG)/.test(e.code ?? '') && !/\d/.test(e.label);
    }
  }
}
const entries = programs.flatMap((p) => p.semesters.flatMap((s) => s.entries));
const counts = {
  programs: programs.length,
  semesters: programs.reduce((n, p) => n + p.semesters.length, 0),
  courses: entries.filter((e) => e.type === 'course').length,
  graduationCourses: entries
    .filter((e) => e.type === 'graduation_choice')
    .flatMap((e) => e.options.flatMap((o) => o.courses)).length,
  special: entries.filter((e) => e.type === 'special').length,
  electiveSlots: entries.filter((e) => e.type === 'elective_slot').length,
  chooseOne: entries.filter((e) => e.type === 'choose_one').length,
  graduationChoices: entries.filter((e) => e.type === 'graduation_choice')
    .length,
  issues: issues.length,
};
const expected = {
  programs: 12,
  semesters: 98,
  courses: 375,
  graduationCourses: 29,
  special: 38,
  electiveSlots: 60,
  chooseOne: 15,
  graduationChoices: 13,
  issues: 26,
};
for (const [k, n] of Object.entries(expected))
  if (counts[k] !== n)
    throw Error(
      `Count mismatch ${k}: ${counts[k]} vs ${n}; inspect source, never force counts`,
    );
const dataset = {
  version: 'uit-teaching-2026-10-23-v1',
  status: 'READY_WITH_WARNINGS',
  sourceHashes: {
    readable: createHash('sha256').update(readable).digest('hex'),
    review: createHash('sha256').update(review).digest('hex'),
  },
  counts,
  issues,
  programs,
};
writeFileSync(
  new URL('frontend/src/static-data/teaching-plans.json', root),
  `${JSON.stringify(dataset, null, 2)}\n`,
);
writeFileSync(
  new URL('frontend/src/static-data/teaching-plans.ts', root),
  `// Generated by scripts/generate-teaching-plans.mjs; do not edit.\nimport type { TeachingDataset } from '../domain/academic/teaching-plan.types.ts';\nexport const teachingDataset: TeachingDataset = ${JSON.stringify(dataset, null, 2)};\n`,
);
console.log(JSON.stringify(counts));
