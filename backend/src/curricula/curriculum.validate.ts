import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadCurriculumFiles } from './curriculum.store';
import { validateCurriculumSelection } from './curriculum.rules';
const root = resolve(__dirname, '../../../..');
const read = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
export function validateDataset() {
  const checks: { check: string; passed: boolean; detail: string }[] = [];
  const check = (name: string, fn: () => void) => {
    try {
      fn();
      checks.push({ check: name, passed: true, detail: '' });
    } catch (e) {
      checks.push({
        check: name,
        passed: false,
        detail: e instanceof Error ? e.message : String(e),
      });
    }
  };
  const documents = loadCurriculumFiles();
  check('all_twelve_parse_and_references_validate', () =>
    assert.equal(documents.length, 12),
  );
  check('cohorts_and_versions_remain_unknown', () =>
    documents.forEach((d) => {
      assert.equal(d.program.cohort, null);
      assert.equal(d.program.version, null);
    }),
  );
  check('nine_unaffected_curricula_preserved', () => {
    for (const d of documents)
      if (
        ![
          'he-thong-thong-tin',
          'truyen-thong-da-phuong-tien',
          'ky-thuat-phan-mem',
        ].includes(d.curriculum_id)
      )
        assert.deepEqual(
          d,
          read('data/curricula/' + d.curriculum_id + '.json'),
        );
  });
  check('requirements_index_regenerated', () =>
    assert.deepEqual(
      read('data/current/curriculum-requirements.json').requirements,
      documents.flatMap((d) => d.requirements),
    ),
  );
  check('groups_index_regenerated', () =>
    assert.deepEqual(
      read('data/current/knowledge-groups.json').groups,
      documents.flatMap((d) =>
        d.knowledge_groups.map((g) => ({
          curriculum_id: d.curriculum_id,
          ...g,
        })),
      ),
    ),
  );
  check('courses_index_regenerated', () =>
    assert.deepEqual(
      read('data/current/courses.json').courses.map(
        (c: { course_code: string }) => c.course_code,
      ),
      [
        ...new Set(
          documents.flatMap((d) =>
            d.course_memberships.map((m) => m.course_code),
          ),
        ),
      ].sort(),
    ),
  );
  check('source_digests_match_archived_bytes', () => {
    for (const s of read('data/current/source-traceability.json').sources)
      assert.equal(
        createHash('sha256')
          .update(readFileSync(resolve(root, s.file)))
          .digest('hex'),
        s.sha256,
      );
  });
  check('open_issues_derived_from_statuses', () => {
    const a = read('data/current/all-issues.json').issues;
    const u = read('data/current/unresolved-issues.json');
    assert.deepEqual(
      u.issues,
      a.filter(
        (i: { resolution_status: string }) =>
          i.resolution_status === 'needs_human_verification',
      ),
    );
    assert.equal(u.count, u.issues.length);
  });
  const ht = documents.find((d) => d.curriculum_id === 'he-thong-thong-tin')!,
    mm = documents.find(
      (d) => d.curriculum_id === 'truyen-thong-da-phuong-tien',
    )!,
    se = documents.find((d) => d.curriculum_id === 'ky-thuat-phan-mem')!;
  check('httt_75_23_45_7_and_two_specializations', () => {
    assert.equal(
      ht.knowledge_groups.find((g) => g.group_id === 'professional')!
        .declared_credits,
      75,
    );
    assert.equal(
      ht.knowledge_groups.find((g) => g.group_id === 'foundation')!
        .declared_credits,
      23,
    );
    assert.equal(
      ht.knowledge_groups.find((g) => g.group_id === 'free_elective')!
        .declared_credits,
      7,
    );
    assert.deepEqual(
      ht.specializations!.map((s) => s.course_codes.length),
      [12, 14],
    );
    for (const s of ht.specializations!)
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
  });
  check('httt_single_3_credit_seminar_is_insufficient', () =>
    assert.equal(
      validateCurriculumSelection(ht, {
        versionId: 'test',
        specializationId: 'is-management',
        pathwayId: 'project_and_seminar',
        seminarCourseCodes: ['IS402'],
        allocations: [],
      }).seminarCreditState,
      'insufficient',
    ),
  );
  check('se409_excluded_from_seminars_but_retained', () => {
    assert.ok(se.course_memberships.some((m) => m.course_code === 'SE409'));
    assert.deepEqual(
      se.graduation_pathways.pathways.find(
        (p) => p.pathway_id === 'project_and_seminar',
      )!.choose_courses!.eligible_course_codes,
      ['SE400', 'SE406', 'SE407', 'SE408'],
    );
  });
  check('multimedia_rebuilt_120_credit_structure', () =>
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
    ),
  );
  check('multimedia_seminar_double_count_rejected', () =>
    assert.throws(() =>
      validateCurriculumSelection(mm, {
        versionId: 'test',
        specializationId: '',
        pathwayId: 'project_and_seminar',
        seminarCourseCodes: ['MM205'],
        allocations: [{ courseCode: 'MM205', groupId: 'direction_ai' }],
      }),
    ),
  );
  check('missing_credit_not_zero', () =>
    assert.equal(
      se.course_memberships.find((m) => m.course_code === 'MM225')!
        .credits_total,
      null,
    ),
  );
  check('no_invented_semester_fields', () => {
    const visit = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(visit);
      else if (v && typeof v === 'object')
        for (const [k, item] of Object.entries(v)) {
          assert.ok(
            ![
              'semester',
              'recommendedSemester',
              'recommended_semester',
            ].includes(k),
          );
          visit(item);
        }
    };
    documents.forEach(visit);
  });
  const summary = {
    checks,
    passed: checks.filter((c) => c.passed).length,
    failed: checks.filter((c) => !c.passed).length,
    limitations: [
      'Historical original TXT roundtrip not executable: original TXT files not supplied.',
      'This validation does not certify cohort applicability or graduation eligibility.',
    ],
  };
  writeFileSync(
    resolve(root, 'data/current/validation-summary.json'),
    JSON.stringify(summary, null, 2) + '\n',
  );
  console.log(JSON.stringify(summary));
  if (summary.failed) process.exitCode = 1;
}
if (require.main === module) validateDataset();
