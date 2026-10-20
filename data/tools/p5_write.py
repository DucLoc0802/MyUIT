# -*- coding: utf-8 -*-
from p4_build import *
import shutil, zipfile, datetime

OUT = '/home/claude/myuit-curriculum-cleaned'
SCHEMA = '1.0'
ROWCLS = ('course_row', 'equivalence_row', 'placeholder_row')

def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f: json.dump(obj, f, ensure_ascii=False, indent=2)

def detect_row_starts(lines):
    out = []
    for i, l in enumerate(lines):
        s = l.rstrip()
        if re.match(r'^\d+\.?\t(%s|MM\*{3}|\*)(\t|$| )' % CODE, s) or re.match(r'^\d+\.?\t\t\S', s): out.append(i + 1)
        elif re.match(r'^%s\t' % CODE, s): out.append(i + 1)
        elif re.fullmatch(r'\d+', s.strip()) and any(re.match(r'^%s\b' % CODE, lines[j].strip()) for j in range(i + 1, min(i + 4, len(lines)))): out.append(i + 1)
    return out

def serial_group(cur, g):
    return dict(group_id=g['group_id'], name=g['name'], original_name=g['original_name'], abbreviation_label=g.get('abbreviation_label'),
                parent_group_id=g['parent_group_id'], parent_inferred=g['parent_inferred'], role=g['role'], structural_kind=g['kind'],
                default_course_type=g['default_course_type'], default_type_basis=g['default_type_basis'],
                declared_credits=g['declared_credits'], declared_credits_theory=g['declared_credits_theory'], declared_credits_practice=g['declared_credits_practice'],
                declared_credits_basis=g['declared_credits_basis'], declared_total_row=g['declared_total_row'], eligible_set_open_per_faculty=bool(g.get('open_list')),
                intro_text=g['intro_text'], path=path_names(cur, g['group_id']),
                source=dict(file=cur['source_file'], line_start=g['source_line'], raw_text=g['original_name']),
                calculated=g['stats'], credit_check=g['check'])

def cur_stats(cur):
    mem = cur['members']
    cnt = Counter(m['course_type'] for m in mem)
    comp = sum(m['credits_total'] or 0 for m in mem if m['course_type'] == 'compulsory' and m['credit_scope'] == 'course')
    slots = sum(s['credits'] or 0 for s in cur['slots'])
    sev = Counter(i['severity'] for i in cur['issues'])
    decl = [dict(group_id=g['group_id'], name=g['original_name'], declared_credits=g['declared_credits'], calculated=g['check'].get('expected_with_children', g['check'].get('pool_distinct_credits', g['check'].get('listed_credits_all_direct'))), status=g['check'].get('status')) for g in cur['groups'].values() if g['declared_credits'] is not None]
    return dict(curriculum_id=cur['curriculum_id'], short_code=cur['short'], source_file=cur['source_file'],
                unique_course_codes=len(mem), course_rows_table=sum(1 for o in cur['occ'] if o['source_kind'] == 'table_row'),
                occurrences_total=len(cur['occ']), summary_listing_occurrences=sum(1 for o in cur['occ'] if o['source_kind'] == 'summary_listing'),
                narrative_mention_occurrences=sum(1 for o in cur['occ'] if o['source_kind'] == 'narrative_mention'),
                membership_by_type=dict(cnt), listed_compulsory_credits_distinct_courses=comp, alternative_slot_credits_counted_once=slots,
                note_listed_compulsory='Chỉ là tổng liệt kê, không phải tổng tín chỉ chương trình.',
                knowledge_groups=len(cur['groups']), declared_group_requirements=decl,
                declared_program_total=120 if cur['short'] == 'TTDPT' else None,
                derived_sum_of_declared_top_level_blocks=cur['derived_total']['value'], derived_sum_method=cur['derived_total']['method'],
                official_total_status='declared_in_source' if cur['short'] == 'TTDPT' else 'Chưa thể xác định tổng tín chỉ đáng tin cậy từ dữ liệu hiện có.',
                special_separate_courses=[m['course_code'] for m in mem if m['credit_status'] == 'special_separate' or m['course_code'] in ('ME001', 'PE231', 'PE232')],
                missing_credit_records=[m['course_code'] for m in mem if m['credit_status'] == 'missing'],
                tc_ne_lt_plus_th=[r['course_code'] for r in cur['row_checks'] if r['kind'] == 'tc_ne_lt_plus_th'],
                alternative_slots=len(cur['slots']), graduation_pathways=[p['pathway_id'] for p in cur['pathways']],
                issues_by_severity=dict(sev), requirement_count=len(cur['reqs']))

def recon(cur):
    L = cur['lines']; lc = Counter(cur['line_class'].values())
    nb = sum(1 for l in L if l.strip())
    det = set(detect_row_starts(L))
    cls_rows = {ln for ln, c in cur['line_class'].items() if c in ROWCLS}
    starts = {o['source']['line_start'] for o in cur['occ'] if o['source_kind'] in ('table_row', 'summary_listing')}
    starts |= {e['line_start'] for e in cur['equivalences']}
    starts |= {r['line'] for r in cur['extras'].get('code_less_rows', [])}
    if 'free_elective_placeholder_row' in cur['extras']: starts.add(cur['extras']['free_elective_placeholder_row']['line'])
    for e in cur['equivalences']:
        if e['line_end'] > e['line_start']: starts.add(e['line_end'])
    unclassified = [ln for ln in range(1, len(L) + 1) if L[ln - 1].strip() and ln not in cur['line_class']]
    return dict(source_file=cur['source_file'], source_file_display_name=cur['source_file_display_name'], file_stats=cur['file_stats'],
                nonblank_lines=nb, line_class_counts=dict(lc), unclassified_nonblank_lines=unclassified,
                row_start_lines_detected_independently=len(det), row_start_lines_classified_as_rows=len(cls_rows & det),
                detected_but_not_extracted=sorted(det - starts - cls_rows), extracted_but_not_detected=sorted(starts - det),
                occurrences_extracted=dict(table_row=sum(1 for o in cur['occ'] if o['source_kind'] == 'table_row'), summary_listing=sum(1 for o in cur['occ'] if o['source_kind'] == 'summary_listing'),
                                           narrative_mention=sum(1 for o in cur['occ'] if o['source_kind'] == 'narrative_mention')),
                alternative_slots=len(cur['slots']), equivalence_rows=len(cur['equivalences']),
                code_less_or_placeholder_rows=len(cur['extras'].get('code_less_rows', [])) + (1 if 'free_elective_placeholder_row' in cur['extras'] else 0),
                narrative_lines_preserved_in_notes=len(cur['notes']),
                rows_skipped=[], status='ok' if not unclassified and not (det - starts - cls_rows) and not (starts - det) else 'needs_review')

def main():
    if os.path.exists(OUT): shutil.rmtree(OUT)
    curs = analyze_all()
    for c in curs: build_cur(c)
    courses, cx = cross_program(curs)
    for c in curs: finish(c)
    gl = global_issues(curs)
    # cross-program global issues
    n = 5
    def gi(sev, cat, title, desc, aff, action, status='needs_human_verification', blocks=None):
        nonlocal n
        gl.append(dict(issue_id='ISS-GLB-%03d' % n, severity=sev, category=cat, title=title, description=desc, affected_curricula=aff, suggested_action=action, resolution_status=status, blocks=blocks or ['none'])); n += 1
    dt = [k for k in cx['name_conflicts'] if k['status'] == 'different_text']
    for k in cx['name_conflicts']:
        k['status'] = k['status']
    for k in cx['credit_conflicts']:
        gi('MEDIUM', 'cross_program', 'Tín chỉ %s khác nhau giữa chương trình: %s' % (k['course_code'], k['status']),
           'INI01 được ghi 2/2/0 ở 7 chương trình, 2/0/2 ở TTDPT, và chỉ 2 TC (không LT/TH) trong đoạn văn của MMTTTDL, ATTT, KTPM. Tổng 2 TC nhất quán; chỉ khác LT/TH. Giữ theo từng chương trình.', [], 'Xác nhận cơ cấu LT/TH của INI01.', blocks=['lt_th_split_only'])
    gi('MEDIUM', 'cross_program', 'Cùng mã môn nhưng tên khác nội dung giữa chương trình', '; '.join('%s: %s' % (k['course_code'], ' | '.join(n_['name'] for n_ in k['observed_names'])) for k in dt if k['course_code'] in ('IT012', 'NT120')),
       [], 'Chọn tên chuẩn khi import vào catalog toàn cục; giữ tên theo chương trình.')
    gi('LOW', 'cross_program', 'Khác biệt hoa/thường, khoảng trắng hoặc ký tự gạch ngang trong tên', 'Mã: %s. Ví dụ SS007/SS008 dùng “‒” (U+2012) ở KHDL và “–” (U+2013) ở các file còn lại.' % ', '.join(k['course_code'] for k in cx['name_conflicts'] if k['course_code'] not in ('IT012', 'NT120')),
       [], 'Dùng proposed_canonical_name; giữ nguyên tên gốc theo chương trình.', status='normalized_safe')
    gi('LOW', 'cross_program', 'MM225 thiếu tín chỉ ở KTPM nhưng có 4/3/1 ở TTDPT', 'Không điền giá trị từ chương trình khác. Chỉ gợi ý để người duyệt đối chiếu.', ['ky-thuat-phan-mem'], 'Xác minh từ nguồn chính thức.')
    gi('MEDIUM', 'cross_program', 'Một số chương trình còn liệt kê mã cũ đã có trong bảng quy đổi của chương trình khác', '; '.join('%s (%s)' % (s['old_code'], ', '.join(u['curriculum'] for u in s['still_listed_in'])) for s in cx['superseded_code_references']) + '. Ví dụ DS322 là mã mới ở KHDL nhưng là mã cũ trong bảng của CNTT. Chưa xác minh phạm vi áp dụng; không tự đổi mã.',
       [], 'Xác minh theo khóa/phiên bản từng chương trình.', blocks=['course_identity_across_cohorts'])
    gi('LOW', 'cross_program', 'Cùng tên môn nhưng mã khác nhau', 'Ví dụ "Học sâu": DS209 (CNTT) và DS337 (KHDL); "Lập trình theo cảm hứng": IE235 và IE312. Tên đồ án/khóa luận/thực tập khác mã theo ngành là bình thường. Không gộp.', [], 'Không cần, trừ khi muốn liên kết tương đương.', status='informational')
    # attach issue ids
    all_issues = []
    for c in curs: all_issues += c['issues']
    ids_by = {c['curriculum_id']: [i['issue_id'] for i in c['issues']] for c in curs}
    # ---------------- curriculum files
    for c in curs:
        recn = recon(c)
        prog_name = c['program_name']
        corr = next((m for m in c['members'] if (m['course_name'] or '').startswith('Giới thiệu ngành')), None)
        doc = dict(
            schema_version=SCHEMA, curriculum_id=c['curriculum_id'],
            program=dict(name=prog_name, name_status='provisional_from_filename', name_corroboration=(dict(course_code=corr['course_code'], course_name=corr['course_name']) if corr else None),
                         specialization=None, cohort=None, version=None, identity_status='provisional', source_file=c['source_file'], source_file_display_name=c['source_file_display_name'],
                         source_format={'A': 'table_blocks_dc_cn_csn', 'B': 'nested_headings_numbered_or_plain', 'D': 'bilingual_multiline_tables'}[c['fmt']] if c['short'] not in ('KHDL', 'CNTT') else 'numbered_section_6x'),
            source_file_stats=c['file_stats'],
            normalization=dict(unicode='NFC', line_endings='LF', whitespace='collapsed in names; raw_text keeps source row text (NFC)', line_numbers='1-based, identical to original file'),
            knowledge_groups=[serial_group(c, g) for g in c['groups'].values()],
            course_memberships=c['members'],
            alternative_slots=[dict(slot_id=s['slot_id'], group_id=s['group_id'], option_codes=s['codes'], slot_credits=s['credits'], combined_source_name=s['combined_name'], source=dict(file=c['source_file'], line_start=s['ln'], line_end=s['ln_end'], raw_text=s['raw'])) for s in c['slots']],
            requirements=c['reqs'],
            graduation_pathways=dict(requirement_id='%s:req:graduation_pathway_choice' % c['curriculum_id'], mode='choose_one_pathway', pathways=c['pathways'], mandatory_companions=c['companions']),
            equivalence_rules=dict(code_mappings=c['equivalences'], language_rules=c['eq_rules']),
            placeholders=dict(code_less_rows=c['extras'].get('code_less_rows', []), free_elective_placeholder_row=c['extras'].get('free_elective_placeholder_row')),
            notes=c['notes'],
            totals=dict(declared_program_total=120 if c['short'] == 'TTDPT' else None, derived_sum_of_declared_top_level_blocks=c['derived_total']['value'], derived_note=c['derived_total']['method'],
                        status='Chưa thể xác định tổng tín chỉ đáng tin cậy từ dữ liệu hiện có.' if c['short'] != 'TTDPT' else 'Tổng 120 TC khai báo trong nguồn và khớp tổng các khối cấp cao nhất.'),
            validation=dict(status='needs_review' if any(i['severity'] in ('HIGH', 'CRITICAL') for i in c['issues']) else 'provisional_ok', issue_ids=ids_by[c['curriculum_id']], global_issue_ids=[g['issue_id'] for g in gl[:2]],
                            reconciliation=recn),
            issues=c['issues'])
        c['doc'] = doc; c['recon'] = recn; c['stats'] = cur_stats(c)
        dump(os.path.join(OUT, 'curricula', c['curriculum_id'] + '.json'), doc)
    # ---------------- shared
    dump(os.path.join(OUT, 'shared', 'courses.json'), dict(schema_version=SCHEMA, note='Catalog tham chiếu toàn cục; tên/tín chỉ theo chương trình nằm trong course_memberships. proposed_canonical_name KHÔNG ghi đè tên gốc.', course_count=len(courses), courses=courses))
    kg = []
    for c in curs:
        for g in c['groups'].values():
            kg.append(dict(curriculum_id=c['curriculum_id'], group_id=g['group_id'], global_group_key='%s::%s' % (c['curriculum_id'], g['group_id']), name=g['name'], original_name=g['original_name'], parent_group_id=g['parent_group_id'], parent_inferred=g['parent_inferred'], role=g['role'], structural_kind=g['kind'], declared_credits=g['declared_credits'], credit_check_status=g['check'].get('status')))
    dump(os.path.join(OUT, 'shared', 'knowledge-groups.json'), dict(schema_version=SCHEMA, note='Chỉ mục phẳng; cấu trúc đầy đủ trong từng curricula/*.json. Không giả định các ngành có chung nhóm.', groups=kg))
    reqs = []
    for c in curs:
        for r in c['reqs']: reqs.append(dict(requirement_id=r['requirement_id'], curriculum_id=c['curriculum_id'], requirement_type=r['requirement_type'], scope_group_id=r.get('scope_group_id'), semantics=r.get('semantics'), minimum_credits=r.get('minimum_credits'), verification_status=r['verification_status'], issue_ids=r['issue_ids']))
    dump(os.path.join(OUT, 'shared', 'curriculum-requirements.json'), dict(schema_version=SCHEMA, note='Chỉ mục các requirement; đối tượng đầy đủ nằm trong curricula/*.json.', rule_types_used=sorted({r['requirement_type'] for r in reqs}), requirements=reqs))
    xref = dict(schema_version=SCHEMA, courses=[dict(course_code=k['course_code'], programs=k['program_short_codes'], course_type_by_program=k['course_type_by_program']) for k in courses],
                same_name_different_codes=cx['same_name_different_codes'], superseded_code_references=cx['superseded_code_references'])
    dump(os.path.join(OUT, 'shared', 'course-cross-reference.json'), xref)
    # ---------------- review
    all_unres = [i for i in all_issues if i['resolution_status'] == 'needs_human_verification'] + [g for g in gl if g['resolution_status'] == 'needs_human_verification']
    all_unres.sort(key=lambda i: (SEV_ORDER[i['severity']], i['issue_id']))
    dump(os.path.join(OUT, 'review', 'unresolved-issues.json'), dict(schema_version=SCHEMA, count=len(all_unres), issues=all_unres))
    dump(os.path.join(OUT, 'review', 'all-issues.json'), dict(schema_version=SCHEMA, global_issues=gl, curriculum_issues=all_issues))
    dump(os.path.join(OUT, 'review', 'cross-program-conflicts.json'), dict(schema_version=SCHEMA, **cx))
    trace = dict(schema_version=SCHEMA, reconciliation={c['curriculum_id']: c['recon'] for c in curs},
                 rule_evidence=[dict(curriculum_id=c['curriculum_id'], requirement_id=r['requirement_id'], requirement_type=r['requirement_type'], verification_status=r['verification_status'], source=r.get('source')) for c in curs for r in c['reqs']] +
                               [dict(curriculum_id=c['curriculum_id'], pathway_id=p['pathway_id'], verification_status=p['verification_status'], source=p['source']) for c in curs for p in c['pathways']],
                 group_declared_credit_evidence=[dict(curriculum_id=c['curriculum_id'], group_id=g['group_id'], declared_credits=g['declared_credits'], basis=g['declared_credits_basis'], evidence=[dict(line=l, text=ws(c['lines'][l - 1])) for l in sorted(set(g['evidence_lines'])) if l and c['lines'][l - 1].strip()]) for c in curs for g in c['groups'].values() if g['declared_credits'] is not None])
    dump(os.path.join(OUT, 'review', 'source-traceability.json'), trace)
    # ---------------- validation (summary written by validate.py too)
    stats = dict(schema_version=SCHEMA, curricula=[c['stats'] for c in curs], totals=dict(files=len(curs), unique_course_codes=len(courses), course_memberships=sum(len(c['members']) for c in curs), occurrences=sum(len(c['occ']) for c in curs)))
    dump(os.path.join(OUT, 'validation', 'curriculum-statistics.json'), stats)
    return curs, courses, cx, gl, all_issues, all_unres

if __name__ == '__main__':
    curs, courses, cx, gl, issues, unres = main()
    print('curricula', len(curs), 'courses', len(courses), 'issues', len(issues), 'global', len(gl), 'unresolved', len(unres))
    for c in curs: print(c['short'], c['recon']['status'], c['recon']['row_start_lines_detected_independently'], c['recon']['row_start_lines_classified_as_rows'], c['recon']['detected_but_not_extracted'], c['recon']['extracted_but_not_detected'], c['recon']['unclassified_nonblank_lines'])
