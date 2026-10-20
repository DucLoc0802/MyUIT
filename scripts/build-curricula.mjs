import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (p) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const hash = (s) => createHash('sha256').update(s).digest('hex');
const write = (p, d) =>
  writeFileSync(resolve(root, p), JSON.stringify(d, null, 2) + '\n');
const inputs = readdirSync(resolve(root, 'data/curricula'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => read('data/curricula/' + f));
const source = (file) => {
  const bytes = readFileSync(resolve(root, 'data/sources/' + file));
  return {
    file: 'data/sources/' + file,
    sha256: hash(bytes),
    lines: bytes.toString('utf8').normalize('NFC').split(/\r?\n/),
  };
};
const is = source('information-systems.updated.md'),
  mm = source('multimedia.updated.md'),
  owner = source('owner-curriculum-task.txt');
const evidence = (s, start, end = start) => ({
  file: s.file,
  sha256: s.sha256,
  line_start: start + 1,
  line_end: end + 1,
  raw_text: s.lines.slice(start, end + 1).join('\n'),
});
const section = (s, text) => {
  const i = s.lines.findIndex((l) => l.includes(text));
  if (i < 0) throw Error('Missing source section ' + text);
  return evidence(s, i, Math.min(i + 5, s.lines.length - 1));
};
const clean = (s) =>
  s
    .replace(/\*\*/g, '')
    .replace(/\u00a0/g, ' ')
    .trim();
const number = (s) =>
  /^\d/.test(s) ? Number(s.match(/^\d+(?:\.\d+)?/)[0]) : null;
function rows(s) {
  return s.lines.flatMap((line, i) => {
    if (!line.startsWith('|')) return [];
    const cols = line.split('|').slice(1, -1).map(clean);
    const at = cols.findIndex((c) => /^[A-Z]{2,4}\d{2,4}$/.test(c));
    if (at < 0) return [];
    const names = cols[at + 1].split(/<br\s*\/?\s*>/i).map(clean);
    const creditsAt =
      s === mm
        ? cols.findIndex((c, j) => j > at && /^(bắt buộc|tự chọn)$/i.test(c)) +
          1
        : at + 2;
    return [
      {
        code: cols[at],
        name: names[0],
        nameEn: names.slice(1).join(' ') || null,
        credits: number(cols[creditsAt]),
        theory: number(cols[creditsAt + 1]),
        practice: number(cols[creditsAt + 2]),
        line: i,
        source: evidence(s, i),
        raw: line,
      },
    ];
  });
}
const isRows = rows(is),
  mmRows = rows(mm);
const curricula = structuredClone(inputs);
const byId = (id) => curricula.find((d) => d.curriculum_id === id);
function reset(d, keepGroups = []) {
  d.knowledge_groups = d.knowledge_groups.filter((g) =>
    keepGroups.includes(g.group_id),
  );
  d.course_memberships = d.course_memberships.filter((m) =>
    m.group_ids.some((g) => keepGroups.includes(g)),
  );
  d.requirements = d.requirements.filter(
    (r) =>
      keepGroups.includes(r.scope_group_id) ||
      (r.requirement_type === 'special_requirement' && r.scope_course_codes),
  );
  d.specializations = [];
  d.alternative_slots = [];
  d.graduation_pathways = {
    mode: 'choose_one_pathway',
    pathways: [],
    mandatory_companions: [],
  };
  d.notes = [];
  d.placeholders = [];
  d.equivalence_rules = { code_mappings: [] };
}
function group(
  d,
  id,
  name,
  credits,
  parent,
  src,
  kind = 'block',
  specializationId = null,
) {
  d.knowledge_groups.push({
    group_id: id,
    name,
    declared_credits: credits,
    parent_group_id: parent,
    parent_inferred: false,
    structural_kind: kind,
    specialization_id: specializationId,
    source: src,
    verification_status: 'source_supported',
  });
  if (credits !== null)
    d.requirements.push({
      requirement_id: `${d.curriculum_id}:req:credits:${id}`,
      curriculum_id: d.curriculum_id,
      requirement_type: 'minimum_credits',
      scope_group_id: id,
      minimum_credits: credits,
      semantics: kind === 'pool' ? 'elective_minimum' : 'declared_block_total',
      specialization_id: specializationId,
      source: src,
      verification_status: 'source_supported',
      issue_ids: [],
    });
}
function member(d, r, groupId, type, specializationId = null) {
  let m = d.course_memberships.find((m) => m.course_code === r.code);
  if (!m) {
    m = {
      membership_id: `${d.curriculum_id}:${r.code}`,
      curriculum_id: d.curriculum_id,
      course_code: r.code,
      course_name: r.name,
      course_name_en: r.nameEn,
      credits_total: r.credits,
      credits_theory: r.theory,
      credits_practice: r.practice,
      credit_status: r.credits === null ? 'special_separate' : 'ok',
      credit_scope: 'course',
      course_type: type,
      classification_basis: 'explicit_label',
      primary_group_id: groupId,
      group_ids: [],
      occurrences: [],
      flags: [],
      specialization_ids: [],
    };
    d.course_memberships.push(m);
  }
  if (!m.group_ids.includes(groupId)) m.group_ids.push(groupId);
  if (specializationId && !m.specialization_ids.includes(specializationId))
    m.specialization_ids.push(specializationId);
  m.occurrences.push({
    occurrence_id: `${d.curriculum_id}:updated:${r.line + 1}`,
    group_id: groupId,
    course_type: type,
    credits_total: r.credits,
    credits_theory: r.theory,
    credits_practice: r.practice,
    specialization_id: specializationId,
    source_kind: 'table_row',
    source: r.source,
  });
}
function resolveIssue(d, id, src, change) {
  const issue = d.issues.find((i) => i.issue_id === id);
  if (!issue) throw Error('Unknown issue ' + id);
  issue.resolution = {
    previous_status: issue.resolution_status,
    change_id: 'curriculum-correction-2026-10-20',
    source: src,
    change,
    affected_objects: [d.curriculum_id],
  };
  issue.resolution_status = 'resolved';
}
function path(
  d,
  id,
  label,
  required,
  choose,
  src,
  status = 'source_supported',
) {
  const gid = 'pathway_' + id;
  group(d, gid, label, null, 'graduation', src, 'pathway');
  const p = {
    pathway_id: id,
    label,
    group_id: gid,
    required_course_codes: required,
    choose_courses: choose,
    credits_required: 10,
    conditions: [
      {
        type: 'external_regulation_reference',
        text: 'Điều kiện đăng ký và công nhận cần đối chiếu quy chế, không tự xác nhận đủ điều kiện tốt nghiệp.',
        computable: false,
      },
    ],
    source: src,
    verification_status: status,
  };
  d.graduation_pathways.pathways.push(p);
  for (const c of required) {
    const m = d.course_memberships.find((m) => m.course_code === c);
    if (m && !m.group_ids.includes(gid)) m.group_ids.push(gid);
  }
  return p;
}

// Updated Information Systems replaces professional/graduation sections only.
const ht = byId('he-thong-thong-tin');
reset(ht, ['general_education']);
group(
  ht,
  'professional',
  'Khối kiến thức giáo dục chuyên nghiệp',
  75,
  null,
  section(is, '3.4 Kh'),
);
group(
  ht,
  'foundation',
  'Cơ sở ngành bắt buộc',
  23,
  'professional',
  section(is, '3.4.1'),
);
group(
  ht,
  'specialized',
  'Một chuyên ngành được lựa chọn',
  45,
  'professional',
  section(is, '3.4.2'),
);
const managementStart = is.lines.findIndex((l) =>
  l.includes('a) Chuyên ngành'),
);
const healthcareStart = is.lines.findIndex((l) =>
  l.includes('b) Chuyên ngành'),
);
const freeStart = is.lines.findIndex((l) =>
  l.includes('Tín chỉ tự chọn tự do'),
);
const gradStart = is.lines.findIndex((l) => l.includes('## 3.5 '));
const mgSemStart = is.lines.findIndex((l) => l.includes('3.5.3'));
const hcSemStart = is.lines.findIndex((l) => l.includes('3.5.4'));
const specs = [
  [
    'is-management',
    'Hệ thống thông tin quản lý',
    managementStart,
    healthcareStart,
    mgSemStart,
    hcSemStart,
  ],
  [
    'is-healthcare',
    'Hệ thống thông tin y tế',
    healthcareStart,
    freeStart,
    hcSemStart,
    is.lines.length,
  ],
];
for (const [id, name, start, end, seminarStart, seminarEnd] of specs) {
  const list = isRows.filter((r) => r.line > start && r.line < end),
    seminars = isRows.filter(
      (r) => r.line > seminarStart && r.line < seminarEnd,
    );
  ht.specializations.push({
    id,
    name,
    required_credits: 45,
    course_codes: list.map((r) => r.code),
    seminar_course_codes: seminars.map((r) => r.code),
    source: evidence(is, start, end - 1),
  });
  group(
    ht,
    id,
    name,
    45,
    'specialized',
    evidence(is, start, end - 1),
    'block',
    id,
  );
  group(
    ht,
    'seminars-' + id,
    'Chuyên đề tốt nghiệp · ' + name,
    null,
    'graduation',
    evidence(is, seminarStart, seminarEnd - 1),
    'pool',
    id,
  );
  for (const r of list) member(ht, r, id, 'compulsory', id);
  for (const r of seminars)
    member(ht, r, 'seminars-' + id, 'graduation_option', id);
}
for (const r of isRows.filter((r) => r.line < managementStart))
  member(ht, r, 'foundation', 'compulsory');
group(
  ht,
  'free_elective',
  'Tự chọn tự do (danh sách gợi ý)',
  7,
  'professional',
  evidence(is, freeStart, gradStart - 1),
  'pool',
);
for (const r of isRows.filter((r) => r.line > freeStart && r.line < gradStart))
  member(ht, r, 'free_elective', 'free_elective');
const oldHt = inputs.find((d) => d.curriculum_id === ht.curriculum_id);
for (const [code, gid, type, credits] of [
  ['INI01', 'free_elective', 'free_elective', 2],
  ['IS502', 'internship', 'compulsory', 2],
  ['IS401', 'graduation', 'graduation_option', 10],
  ['IS503', 'graduation', 'graduation_option', 10],
  ['IS407', 'graduation', 'graduation_option', 6],
]) {
  const old = oldHt.course_memberships.find((m) => m.course_code === code);
  const idx = is.lines.findIndex((l) => l.includes(code));
  member(
    ht,
    {
      code,
      name: old?.course_name ?? 'Đồ án tốt nghiệp',
      nameEn: null,
      credits,
      theory: null,
      practice: null,
      line: idx,
      source: evidence(is, idx),
    },
    gid,
    type,
  );
}
group(
  ht,
  'graduation',
  'Khối kiến thức tốt nghiệp',
  12,
  null,
  section(is, '## 3.5 '),
);
group(
  ht,
  'internship',
  'Thực tập doanh nghiệp bắt buộc',
  2,
  'graduation',
  section(is, '3.5.1'),
);
ht.graduation_pathways.mandatory_companions = [
  {
    group_id: 'internship',
    course_codes: ['IS502'],
    credits: 2,
    role: 'mandatory_companion',
  },
];
path(
  ht,
  'thesis',
  'Khóa luận tốt nghiệp',
  ['IS401'],
  null,
  section(is, '3.5.2'),
);
path(
  ht,
  'enterprise_project',
  'Đồ án tốt nghiệp tại doanh nghiệp',
  ['IS503'],
  null,
  section(is, 'IS503,'),
);
path(
  ht,
  'project_and_seminar',
  'Đồ án 6 TC và tối thiểu 4 TC chuyên đề thuộc chuyên ngành',
  ['IS407'],
  {
    rule: 'minimum_credits',
    minimum_credits: 4,
    eligible_course_codes: ['IS402', 'IS355', 'IS353', 'IS406'],
    eligible_by_specialization: Object.fromEntries(
      ht.specializations.map((s) => [s.id, s.seminar_course_codes]),
    ),
    eligible_set_status: 'open_list_per_faculty',
    combination_requires_review: true,
  },
  section(is, 'o Đồ án tốt nghiệp (IS407'),
  'needs_review',
);
ht.requirements.push({
  requirement_id: ht.curriculum_id + ':req:specialization',
  requirement_type: 'choose_one_specialization',
  specialization_ids: ht.specializations.map((s) => s.id),
  verification_status: 'source_supported',
  source: section(is, 'Sinh viên lựa chọn'),
});
ht.requirements.find(
  (r) => r.scope_group_id === 'free_elective',
).eligibility_policy = {
  open: true,
  requires_approval_for_unlisted: true,
  no_equivalent_double_count: true,
  text: is.lines[freeStart],
  source: evidence(is, freeStart),
};
ht.totals = {
  declared_program_total: null,
  derived_sum_of_declared_top_level_blocks: 132,
  derived_note:
    '45 historical general + 75 updated professional + 12 updated graduation; not a declared program total.',
};
for (const id of ['002', '003', '006', '007', '008'])
  resolveIssue(
    ht,
    'ISS-HTTT-' + id,
    section(is, '3.4.2'),
    'Replaced superseded mixed-specialization block and graduation interpretation using updated sections 3.4–3.5. External approval and seminar combinations remain unverified.',
  );
resolveIssue(
  ht,
  'ISS-HTTT-001',
  evidence(is, gradStart, is.lines.length - 1),
  'Updated sections 3.5.2–3.5.4 explicitly classify IS407 and IS353/IS355/IS402/IS406 as project/seminar graduation alternatives. They are not universally compulsory courses.',
);
ht.issues.push({
  issue_id: 'ISS-HTTT-009',
  curriculum_id: ht.curriculum_id,
  severity: 'MEDIUM',
  title: 'Cách phối hợp nhiều chuyên đề 3 tín chỉ cần đối chiếu',
  description:
    'Yêu cầu tối thiểu 4 TC được giữ nguyên; một môn 3 TC không đủ. Chưa tự công nhận cách phối hợp hoặc môn ngoài danh sách.',
  resolution_status: 'needs_human_verification',
  blocks: ['seminar_combination_approval'],
  source: section(is, 'o Đồ án tốt nghiệp (IS407'),
});

// Updated Multimedia: every course row is rebuilt, including repeated seminar occurrences.
const mt = byId('truyen-thong-da-phuong-tien');
reset(mt);
let current = null;
for (let i = 0; i < mm.lines.length; i++) {
  const l = mm.lines[i];
  const add = (id, name, credits, parent, kind = 'block') => {
    current = id;
    group(
      mt,
      id,
      name,
      credits,
      parent,
      evidence(mm, i),
      'block' === kind ? 'block' : kind,
    );
  };
  if (l.startsWith('##') && l.includes('5.3'))
    add('general', 'Khối kiến thức giáo dục đại cương', 45, null);
  else if (l.includes('**Chính trị pháp luật (13'))
    add('political_law', 'Chính trị pháp luật', 13, 'general');
  else if (l.includes('**Giáo dục thể chất'))
    add(
      'pe_defense',
      'Giáo dục thể chất và quốc phòng',
      null,
      'general',
      'special_separate',
    );
  else if (l.startsWith('|') && l.includes('Ngoại ngữ (12'))
    add('foreign_language', 'Ngoại ngữ', 12, 'general');
  else if (l.includes('**Toán – Tin học'))
    add('math_it_science', 'Toán – Tin học – Khoa học tự nhiên', 10, 'general');
  else if (l.includes('**Khoa học xã hội'))
    add(
      'social_arts_econ_mgmt',
      'Khoa học xã hội – Nghệ thuật – Kinh tế – Quản lý',
      10,
      'general',
    );
  else if (l.startsWith('##') && l.includes('5.4'))
    add('foundation', 'Cơ sở ngành', 31, null);
  else if (l.includes('**Bắt buộc cơ sở'))
    add('foundation_required', 'Cơ sở ngành bắt buộc', 27, 'foundation');
  else if (l.includes('**Tự chọn cơ sở'))
    add('foundation_elective', 'Cơ sở ngành tự chọn', 4, 'foundation', 'pool');
  else if (l.startsWith('##') && l.includes('5.5'))
    add('specialization_elective', 'Chuyên ngành tự chọn', 28, null, 'pool');
  else if (l.includes('**Hướng ngành AI'))
    add(
      'direction_ai',
      'AI ứng dụng trong TTĐPT',
      null,
      'specialization_elective',
      'pool',
    );
  else if (l.includes('**Hướng ngành Thiết kế'))
    add(
      'direction_design',
      'Thiết kế đa phương tiện',
      null,
      'specialization_elective',
      'pool',
    );
  else if (l.includes('**Hướng ngành Công nghệ'))
    add(
      'direction_marketing',
      'Công nghệ marketing',
      null,
      'specialization_elective',
      'pool',
    );
  else if (l.startsWith('##') && l.includes('5.6'))
    add('free_elective', 'Tự chọn tự do (danh sách gợi ý)', 6, null, 'pool');
  else if (l.startsWith('##') && l.includes('5.7'))
    add('graduation', 'Khối kiến thức tốt nghiệp', 10, null);
  else if (l.startsWith('Bảng16:'))
    add('seminar_list', 'Chuyên đề tốt nghiệp', null, 'graduation', 'pool');
  const r = mmRows.find((r) => r.line === i);
  if (r) {
    if (!current) throw Error('Ungrouped row');
    member(
      mt,
      r,
      current,
      current === 'free_elective'
        ? 'free_elective'
        : current === 'graduation' || current === 'seminar_list'
          ? 'graduation_option'
          : current.startsWith('direction_') ||
              current === 'foundation_elective'
            ? 'elective'
            : 'compulsory',
    );
  }
}
const seminarCodes = mt.course_memberships
  .filter((m) => m.group_ids.includes('seminar_list'))
  .map((m) => m.course_code);
path(
  mt,
  'project_and_seminar',
  'Đồ án 6 TC và một chuyên đề 4 TC',
  ['MM504'],
  {
    rule: 'choose_one_course',
    min_courses: 1,
    minimum_credits: 4,
    eligible_course_codes: seminarCodes,
    excludes_from_requirement: 'specialization_elective',
  },
  section(mm, '5.7 Khối'),
);
path(
  mt,
  'enterprise_project',
  'Đồ án tốt nghiệp tại doanh nghiệp',
  ['MM506'],
  null,
  section(mm, '5.7 Khối'),
);
path(
  mt,
  'thesis',
  'Khóa luận tốt nghiệp',
  ['MM505'],
  null,
  section(mm, '5.7 Khối'),
);
mt.credit_allocation_policy = {
  exclusive_groups: ['specialization_elective', 'free_elective', 'graduation'],
  one_course_one_allocation: true,
  source: section(mm, 'Các môn chuyên đề là'),
};
mt.requirements.find(
  (r) => r.scope_group_id === 'free_elective',
).eligibility_policy = {
  open: true,
  requires_approval_for_unlisted: true,
  no_equivalent_double_count: true,
  text: mm.lines
    .slice(
      mm.lines.findIndex((l) => l.includes('Sinh viên cần tích lũy')),
      mm.lines.findIndex((l) => l.includes('Bảng 14:')),
    )
    .join('\n'),
  source: section(mm, '5.6 Khối'),
};
mt.requirements.find(
  (r) => r.scope_group_id === 'specialization_elective',
).eligibility_policy = {
  open: true,
  requires_approval_for_unlisted: true,
  text: mm.lines.find((l) => l.startsWith('Sinh viên có thể đăng ký')),
  source: section(mm, '5.5 Khối'),
};
mt.totals = {
  declared_program_total: 120,
  derived_sum_of_declared_top_level_blocks: 120,
};
for (const id of ['002', '004', '005'])
  resolveIssue(
    mt,
    'ISS-TTDPT-' + id,
    section(mm, '5.7 Khối'),
    'Rebuilt sections 5.3–5.7: 45+31+28+6+10=120; MM302 elective; mutually exclusive seminar allocation.',
  );
mt.issues.push({
  issue_id: 'ISS-TTDPT-012',
  curriculum_id: mt.curriculum_id,
  severity: 'MEDIUM',
  title: 'LT/TH của MM213 khác nhau giữa hai bảng',
  description:
    'Bảng 13 ghi 4/2/1, Bảng 16 ghi 4/3/1. Giữ từng lần xuất hiện; không tự sửa thành phần tín chỉ.',
  resolution_status: 'needs_human_verification',
  blocks: ['credit_lt_th_split_only'],
  source: mt.course_memberships
    .find((m) => m.course_code === 'MM213')
    .occurrences.map((o) => o.source),
});

// Explicit owner decision, independent from proposal/source confidence.
const se = byId('ky-thuat-phan-mem'),
  eligibility = ['SE400', 'SE406', 'SE407', 'SE408'];
const sePath = se.graduation_pathways.pathways.find(
  (p) => p.pathway_id === 'project_and_seminar',
);
const decision = section(owner, 'SE409 is NOT eligible');
for (const rule of [
  sePath.choose_courses,
  se.requirements.find((r) =>
    r.requirement_id.endsWith(':pathway_seminar_selection'),
  ).detail,
]) {
  rule.eligible_course_codes = eligibility;
  rule.eligible_set_status = 'user_confirmed';
  rule.uncertain_course_codes = [];
  rule.decision_source = decision;
}
sePath.verification_status = 'user_confirmed';
se.requirements.find((r) =>
  r.requirement_id.endsWith(':pathway_seminar_selection'),
).verification_status = 'user_confirmed';
resolveIssue(
  se,
  'ISS-KTPM-005',
  decision,
  'Only STT 2–5 may satisfy this seminar requirement; SE409 retained as a course and historical table row.',
);

function statistics(ds) {
  const per = ds.map((d) => ({
    id: d.curriculum_id,
    courses: d.course_memberships.length,
    occurrences: d.course_memberships.reduce(
      (n, m) => n + m.occurrences.length,
      0,
    ),
    groups: d.knowledge_groups.length,
    requirements: d.requirements.length,
    pathways: d.graduation_pathways.pathways.length,
    missing_credit_records: d.course_memberships
      .filter((m) => m.credits_total === null)
      .map((m) => m.course_code),
  }));
  return {
    curricula: ds.length,
    unique_course_codes: new Set(
      ds.flatMap((d) => d.course_memberships.map((m) => m.course_code)),
    ).size,
    memberships: per.reduce((n, p) => n + p.courses, 0),
    occurrences: per.reduce((n, p) => n + p.occurrences, 0),
    groups: per.reduce((n, p) => n + p.groups, 0),
    requirements: per.reduce((n, p) => n + p.requirements, 0),
    per_curriculum: per,
  };
}
const originalIssues = read('data/review/all-issues.json');
const allIssues = [
  ...originalIssues.global_issues,
  ...curricula.flatMap((d) => d.issues),
];
const unresolved = allIssues.filter(
  (i) => i.resolution_status === 'needs_human_verification',
);
for (const d of curricula) {
  if (
    ['he-thong-thong-tin', 'truyen-thong-da-phuong-tien'].includes(
      d.curriculum_id,
    )
  ) {
    d.validation = {
      status: 'needs_review',
      issue_ids: d.issues
        .filter((i) => i.resolution_status === 'needs_human_verification')
        .map((i) => i.issue_id),
      global_issue_ids: ['ISS-GLB-001', 'ISS-GLB-002'],
      updated_sources: [d === ht ? is.file : mm.file],
      historical_validation: '../../validation/validation-summary.json',
    };
  }
}
const output = 'data/current';
mkdirSync(resolve(root, output, 'curricula'), { recursive: true });
for (const d of curricula)
  write(`${output}/curricula/${d.curriculum_id}.json`, d);
const members = curricula.flatMap((d) => d.course_memberships);
write(output + '/curriculum-statistics.json', statistics(curricula));
const crossReference = [...new Set(members.map((m) => m.course_code))]
  .sort()
  .map((code) => ({
    course_code: code,
    memberships: members
      .filter((m) => m.course_code === code)
      .map((m) => ({
        curriculum_id: m.curriculum_id,
        name: m.course_name,
        type: m.course_type,
        group_ids: m.group_ids,
        credits: m.credits_total,
        theory: m.credits_theory,
        practice: m.credits_practice,
      })),
  }));
write(output + '/course-cross-reference.json', { courses: crossReference });
write(output + '/cross-program-conflicts.json', {
  note: 'Source observations are preserved; differences do not imply course equivalence or a globally verified replacement.',
  courses: crossReference.filter(
    (c) =>
      new Set(c.memberships.map((m) => m.name)).size > 1 ||
      new Set(
        c.memberships.map((m) =>
          JSON.stringify([m.credits, m.theory, m.practice]),
        ),
      ).size > 1,
  ),
});
write(output + '/courses.json', {
  courses: [...new Set(members.map((m) => m.course_code))]
    .sort()
    .map((code) => ({
      course_code: code,
      observations: members
        .filter((m) => m.course_code === code)
        .map((m) => ({
          curriculum_id: m.curriculum_id,
          name: m.course_name,
          credits: m.credits_total,
          theory: m.credits_theory,
          practice: m.credits_practice,
        })),
    })),
});
write(output + '/curriculum-requirements.json', {
  requirements: curricula.flatMap((d) => d.requirements),
});
write(output + '/knowledge-groups.json', {
  groups: curricula.flatMap((d) =>
    d.knowledge_groups.map((g) => ({ curriculum_id: d.curriculum_id, ...g })),
  ),
});
write(output + '/unresolved-issues.json', {
  count: unresolved.length,
  issues: unresolved,
});
write(output + '/all-issues.json', { issues: allIssues });
write(output + '/source-traceability.json', {
  sources: [is, mm, owner].map(({ file, sha256 }) => ({ file, sha256 })),
  rules: curricula.flatMap((d) =>
    d.requirements.map((r) => ({
      curriculum_id: d.curriculum_id,
      requirement_id: r.requirement_id,
      source: r.source ?? null,
    })),
  ),
  resolved_issues: allIssues.filter((i) => i.resolution_status === 'resolved'),
});
const comparisons = curricula.map((d) => {
  const before = inputs.find((x) => x.curriculum_id === d.curriculum_id);
  const oldCodes = new Set(before.course_memberships.map((m) => m.course_code)),
    newCodes = new Set(d.course_memberships.map((m) => m.course_code));
  return {
    id: d.curriculum_id,
    added: [...newCodes].filter((c) => !oldCodes.has(c)),
    superseded_memberships: [...oldCodes].filter((c) => !newCodes.has(c)),
    resolved_issues: d.issues
      .filter((i) => i.resolution_status === 'resolved')
      .map((i) => i.issue_id),
  };
});
write(output + '/change-report.json', {
  change_id: 'curriculum-correction-2026-10-20',
  before: statistics(inputs),
  after: statistics(curricula),
  before_open_issues: read('data/review/unresolved-issues.json').count,
  after_open_issues: unresolved.length,
  comparisons,
  limitations: [
    'No cohort/version is verified.',
    'Historical TXT source files are not supplied; historical 62/62 checks are not rerun.',
    'HTTT seminar combinations, external approvals and equivalence applicability remain unverified.',
    'MM222 and MM213 theory/practice inconsistencies are retained.',
  ],
});
const beforeStats = statistics(inputs),
  afterStats = statistics(curricula);
writeFileSync(
  resolve(root, output, 'data-quality-report.md'),
  [
    '# Curriculum data correction report',
    '',
    'Generated from historical inputs, the two archived updated documents and explicit owner confirmation. Historical files remain unchanged. No cohort applicability or graduation eligibility is certified.',
    '',
    '| Metric | Before | After |',
    '|---|---:|---:|',
    ...[
      'curricula',
      'unique_course_codes',
      'memberships',
      'occurrences',
      'groups',
      'requirements',
    ].map((k) => `| ${k} | ${beforeStats[k]} | ${afterStats[k]} |`),
    `| open issues | ${read('data/review/unresolved-issues.json').count} | ${unresolved.length} |`,
    '',
    '## Membership reconciliation',
    ...comparisons
      .filter(
        (c) =>
          c.added.length ||
          c.superseded_memberships.length ||
          c.resolved_issues.length,
      )
      .flatMap((c) => [
        '',
        `### ${c.id}`,
        `Added memberships: ${c.added.join(', ') || 'none'}.`,
        `Superseded relationships: ${c.superseded_memberships.join(', ') || 'none'}; global identities are retained.`,
        `Resolved issues: ${c.resolved_issues.join(', ') || 'none'}.`,
      ]),
    '',
    '## Remaining limits',
    'All cohort/version metadata remains unknown. HTTT seminar combinations, external approvals and equivalence applicability require review. MM222 and MM213 source credit splits remain inconsistent. Missing MM225 credits remain null. Original TXT source files are unavailable; the historical 62/62 validation is not a rerun of current data. See unresolved-issues.json, source-traceability.json and validation-summary.json for evidence and actual checks.',
    '',
  ].join('\n'),
);
console.log(
  JSON.stringify(
    {
      before: statistics(inputs),
      after: statistics(curricula),
      openIssues: unresolved.length,
      comparisons,
    },
    null,
    2,
  ),
);
