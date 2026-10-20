import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  parseCurriculum,
  selectedCourses,
  specializationsFor,
  validateCurriculumSelection,
  mergeCurriculaCatalog,
  type CurriculumSelectionInput,
} from '../src/curricula/curriculum.rules';
import {
  loadCurriculumFiles,
  curriculumHash,
} from '../src/curricula/curriculum.store';
import { publicCurriculum } from '../src/curricula/curriculum.presentation';
import { catalogFixture } from './catalog.fixture';
import {
  parseCatalog,
  searchCatalog,
} from '../src/course-catalog/catalog.rules';

const documents = loadCurriculumFiles();
const get = (id: string) => documents.find((d) => d.curriculum_id === id)!;
const ht = get('he-thong-thong-tin'),
  mm = get('truyen-thong-da-phuong-tien'),
  se = get('ky-thuat-phan-mem');
const selection = (
  change: Partial<CurriculumSelectionInput> = {},
): CurriculumSelectionInput => ({
  versionId: 'test',
  specializationId: '',
  pathwayId: '',
  seminarCourseCodes: [],
  allocations: [],
  ...change,
});
test('twelve curricula and regenerated indexes agree; nine unaffected curricula are preserved', () => {
  assert.equal(documents.length, 12);
  const members = documents.flatMap((d) => d.course_memberships);
  assert.equal(members.length, 856);
  assert.equal(new Set(members.map((m) => m.course_code)).size, 472);
  for (const d of documents) {
    parseCurriculum(d);
    if (
      ![
        'he-thong-thong-tin',
        'truyen-thong-da-phuong-tien',
        'ky-thuat-phan-mem',
      ].includes(d.curriculum_id)
    )
      assert.deepEqual(
        d,
        JSON.parse(
          readFileSync(
            resolve(
              __dirname,
              '../../../data/curricula/' + d.curriculum_id + '.json',
            ),
            'utf8',
          ),
        ),
      );
  }
  const index = JSON.parse(
    readFileSync(
      resolve(__dirname, '../../../data/current/curriculum-requirements.json'),
      'utf8',
    ),
  ) as { requirements: unknown[] };
  assert.deepEqual(
    index.requirements,
    documents.flatMap((d) => d.requirements),
  );
  assert.equal(
    se.course_memberships.find((m) => m.course_code === 'MM225')!.credits_total,
    null,
  );
});
test('curriculum integrity rejects cycles, duplicate memberships and unknown requirement/pathway course references', () => {
  for (const mutate of [
    (d: typeof ht) => {
      d.course_memberships.push(d.course_memberships[0]!);
    },
    (d: typeof ht) => {
      d.knowledge_groups[0]!.parent_group_id = d.knowledge_groups[0]!.group_id;
    },
    (d: typeof ht) => {
      d.requirements[0]!.eligible_course_codes = ['ZZ9999'];
    },
    (d: typeof ht) => {
      d.graduation_pathways.pathways[0]!.required_course_codes = ['ZZ9999'];
    },
  ]) {
    const d = structuredClone(ht);
    mutate(d);
    assert.throws(() => parseCurriculum(d));
  }
});
test('Information Systems: 75 = 23 + one 45-credit specialization + 7; shared identities counted once', () => {
  const credits = (id: string) =>
    ht.knowledge_groups.find((g) => g.group_id === id)!.declared_credits;
  assert.equal(credits('professional'), 75);
  assert.equal(credits('foundation'), 23);
  assert.equal(credits('free_elective'), 7);
  assert.equal(ht.specializations!.length, 2);
  for (const [id, count] of [
    ['is-management', 12],
    ['is-healthcare', 14],
  ] as const) {
    const s = ht.specializations!.find((s) => s.id === id)!;
    assert.equal(s.course_codes.length, count);
    assert.equal(
      s.course_codes.reduce(
        (n, c) =>
          n +
          ht.course_memberships.find((m) => m.course_code === c)!
            .credits_total!,
        0,
      ),
      45,
    );
  }
  const management = selectedCourses(ht, 'is-management'),
    health = selectedCourses(ht, 'is-healthcare');
  assert.equal(management.filter((m) => m.course_code === 'IS217').length, 1);
  assert.ok(!management.some((m) => m.course_code === 'IS344'));
  assert.ok(!health.some((m) => m.course_code === 'IS336'));
  assert.equal(ht.graduation_pathways.mandatory_companions[0]!.credits, 2);
  assert.deepEqual(
    ht.graduation_pathways.mandatory_companions[0]!.course_codes,
    ['IS502'],
  );
  assert.equal(
    ht.requirements.some((r) => r.minimum_credits === 15),
    false,
  );
  assert.equal(ht.graduation_pathways.pathways.length, 3);
});
test('Information Systems seminar amount never equates one 3-credit course to 4; cross-specialization courses fail', () => {
  const input = selection({
    specializationId: 'is-management',
    pathwayId: 'project_and_seminar',
    seminarCourseCodes: ['IS402'],
  });
  assert.equal(
    validateCurriculumSelection(ht, input).seminarCreditState,
    'insufficient',
  );
  assert.equal(
    validateCurriculumSelection(ht, { ...input, seminarCourseCodes: ['IS355'] })
      .seminarCreditState,
    'credit_amount_met',
  );
  assert.equal(
    validateCurriculumSelection(ht, {
      ...input,
      seminarCourseCodes: ['IS402', 'IS353'],
    }).requiresReview,
    true,
  );
  assert.throws(() =>
    validateCurriculumSelection(ht, {
      ...input,
      seminarCourseCodes: ['IS406'],
    }),
  );
  assert.equal(
    validateCurriculumSelection(ht, { ...input, seminarCourseCodes: ['IS355'] })
      .graduationEligibility,
    'unverified',
  );
});
test('Software Engineering owner decision excludes SE409 only from seminar eligibility', () => {
  const p = se.graduation_pathways.pathways.find(
    (p) => p.pathway_id === 'project_and_seminar',
  )!;
  assert.deepEqual(p.choose_courses!.eligible_course_codes, [
    'SE400',
    'SE406',
    'SE407',
    'SE408',
  ]);
  assert.deepEqual(p.required_course_codes, ['SE507']);
  assert.equal(p.choose_courses!.min_courses, 1);
  assert.ok(se.course_memberships.some((m) => m.course_code === 'SE409'));
  assert.ok(p.source.raw_text!.includes('SE409'));
  assert.equal(p.verification_status, 'user_confirmed');
  assert.throws(() =>
    validateCurriculumSelection(
      se,
      selection({ pathwayId: p.pathway_id, seminarCourseCodes: ['SE409'] }),
    ),
  );
});
test('Multimedia full reconciliation: new 120-credit structure, ENG language, elective internship and retained source conflicts', () => {
  assert.deepEqual(
    [
      'general',
      'foundation',
      'specialization_elective',
      'free_elective',
      'graduation',
    ].map(
      (id) =>
        mm.knowledge_groups.find((g) => g.group_id === id)!.declared_credits,
    ),
    [45, 31, 28, 6, 10],
  );
  assert.equal(mm.totals.declared_program_total, 120);
  assert.equal(mm.alternative_slots.length, 0);
  for (const c of ['ENG01', 'ENG02', 'ENG03', 'MM301', 'INI01'])
    assert.ok(mm.course_memberships.some((m) => m.course_code === c));
  assert.equal(
    mm.course_memberships.some(
      (m) => m.course_code.startsWith('PET') || m.course_code.startsWith('IEL'),
    ),
    false,
  );
  assert.equal(
    mm.course_memberships.find((m) => m.course_code === 'MM302')!.course_type,
    'free_elective',
  );
  assert.equal(mm.graduation_pathways.mandatory_companions.length, 0);
  assert.equal(
    mm.course_memberships.find((m) => m.course_code === 'MM222')!.credits_total,
    4,
  );
  assert.equal(
    mm.course_memberships.find((m) => m.course_code === 'MM222')!
      .credits_practice,
    0,
  );
  assert.equal(
    mm.course_memberships.find((m) => m.course_code === 'MM213')!
      .occurrences[0]!.credits_theory,
    2,
  );
  assert.equal(
    mm.course_memberships.find((m) => m.course_code === 'MM213')!
      .occurrences[1]!.credits_theory,
    3,
  );
  assert.equal(mm.specializations!.length, 0);
  assert.equal(mm.graduation_pathways.pathways.length, 3);
});
test('one course cannot occupy incompatible allocations, or serve simultaneously as seminar and specialized elective', () => {
  const c = selection({
    pathwayId: 'project_and_seminar',
    seminarCourseCodes: ['MM205'],
  });
  assert.equal(
    validateCurriculumSelection(mm, c).seminarCreditState,
    'credit_amount_met',
  );
  assert.throws(() =>
    validateCurriculumSelection(mm, {
      ...c,
      allocations: [{ courseCode: 'MM205', groupId: 'direction_ai' }],
    }),
  );
  assert.throws(() =>
    validateCurriculumSelection(
      mm,
      selection({
        allocations: [
          { courseCode: 'MM205', groupId: 'direction_ai' },
          { courseCode: 'MM205', groupId: 'seminar_list' },
        ],
      }),
    ),
  );
  assert.throws(() =>
    validateCurriculumSelection(mm, {
      ...c,
      seminarCourseCodes: ['MM205', 'MM207'],
    }),
  );
  assert.throws(() =>
    validateCurriculumSelection(
      mm,
      selection({
        allocations: [{ courseCode: 'ZZ9999', groupId: 'free_elective' }],
      }),
    ),
  );
});
test('source versions are deterministic; catalog enrichment preserves existing descriptions, credits and relationships', () => {
  assert.equal(curriculumHash(ht), curriculumHash(structuredClone(ht)));
  const base = catalogFixture(),
    original = structuredClone(base),
    merged = mergeCurriculaCatalog(base, documents);
  assert.deepEqual(base, original);
  for (const c of original.courses) {
    const updated = merged.courses.find((v) => v.code === c.code)!;
    assert.equal(updated.description, c.description);
    assert.equal(updated.credits, c.credits);
    assert.deepEqual(updated.requirements, c.requirements);
    assert.deepEqual(
      updated.classifications.filter(
        (c) => !c.programId.startsWith('reference-'),
      ),
      c.classifications,
    );
  }
  assert.equal(merged.programs.length, original.programs.length + 12);
  parseCatalog(merged);
  const shared = merged.courses
    .find((c) => c.code === 'IS201')!
    .classifications.find(
      (c) => c.programId === 'reference-he-thong-thong-tin',
    )!;
  assert.deepEqual(
    shared.specializations!.map((s) => [s.id, s.requirementType]),
    [
      ['is-management', 'required'],
      ['is-healthcare', 'required'],
    ],
  );
  assert.ok(
    searchCatalog(merged, {
      programId: 'reference-he-thong-thong-tin',
      knowledgeGroup: 'Hệ thống thông tin y tế',
      q: 'IS201',
    }).items.some((c) => c.code === 'IS201'),
  );
  assert.ok(merged.courses.some((c) => c.code === 'SE409'));
  const view = publicCurriculum(ht, 'test', 'is-management');
  assert.equal(view.cohort, null);
  assert.equal(view.graduationEligibility, 'unverified');
  assert.equal(specializationsFor(get('an-toan-thong-tin')).length, 2);
});
