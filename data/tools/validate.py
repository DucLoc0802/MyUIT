# -*- coding: utf-8 -*-
"""Independent validation: re-reads generated JSON + source TXT. Writes validation/validation-summary.json."""
import json, os, re, glob, unicodedata, sys
OUT = '/home/claude/myuit-curriculum-cleaned'
SRC = '/mnt/user-data/uploads'
CODE = r'[A-Z]{2,4}\d{2,4}'
res = []
def chk(name, ok, detail=''):
    res.append(dict(check=name, passed=bool(ok), detail=detail))
    return ok

# 1 parse every JSON
files = sorted(glob.glob(OUT + '/**/*.json', recursive=True))
data = {}
for f in files:
    try: data[f] = json.load(open(f, encoding='utf-8')); 
    except Exception as e: chk('json_parse:' + f, False, str(e))
chk('all_json_parse', len(data) == len(files), '%d files' % len(files))

cur = {os.path.basename(f)[:-5]: d for f, d in data.items() if '/curricula/' in f}
chk('twelve_curricula', len(cur) == 12, str(len(cur)))
src_files = sorted(os.listdir(SRC))
chk('all_source_files_processed', {d['program']['source_file'] for d in cur.values()} == set(src_files), '')
courses = {c['course_code']: c for c in data[OUT + '/shared/courses.json']['courses']}
# 2 schema consistency
keys = {tuple(sorted(d.keys())) for d in cur.values()}
chk('schema_keys_consistent_across_curricula', len(keys) == 1, str(len(keys)))
# 3 referential integrity
ok = True; bad = []
for cid, d in cur.items():
    gids = {g['group_id'] for g in d['knowledge_groups']}
    for g in d['knowledge_groups']:
        if g['parent_group_id'] and g['parent_group_id'] not in gids: ok = False; bad.append((cid, 'parent', g['group_id']))
    codes = {m['course_code'] for m in d['course_memberships']}
    seen = set()
    for m in d['course_memberships']:
        if m['course_code'] in seen: ok = False; bad.append((cid, 'dup_membership', m['course_code']))
        seen.add(m['course_code'])
        if m['course_code'] not in courses: ok = False; bad.append((cid, 'not_in_catalog', m['course_code']))
        for gg in m['group_ids']:
            if gg not in gids: ok = False; bad.append((cid, 'group_ref', m['course_code'], gg))
        if cid not in courses[m['course_code']]['programs']: ok = False; bad.append((cid, 'catalog_program_missing', m['course_code']))
    for r in d['requirements']:
        for k in ('scope_group_id',):
            if r.get(k) and r[k] not in gids: ok = False; bad.append((cid, 'req_group', r['requirement_id']))
        for k in ('eligible_group_ids', 'scope_group_ids', 'group_ids'):
            for gg in (r.get(k) or []):
                if gg not in gids: ok = False; bad.append((cid, 'req_group_list', r['requirement_id'], gg))
        for c in (r.get('eligible_course_codes') or []):
            if c not in codes: ok = False; bad.append((cid, 'req_course', r['requirement_id'], c))
        for k in ('options',):
            for o in (r.get(k) or []):
                if o['course_code'] not in codes: ok = False; bad.append((cid, 'slot_course', o['course_code']))
    for p in d['graduation_pathways']['pathways']:
        if p['group_id'] not in gids: ok = False; bad.append((cid, 'pathway_group', p['pathway_id']))
        for c in p['required_course_codes'] + (p.get('candidate_course_codes') or []) + ((p.get('choose_courses') or {}).get('eligible_course_codes') or []) + ((p.get('choose_courses') or {}).get('recommended_course_codes') or []):
            if c not in codes: ok = False; bad.append((cid, 'pathway_course', p['pathway_id'], c))
    for it in d['issues']:
        for gg in it['affected_group_ids']:
            if gg not in gids: ok = False; bad.append((cid, 'issue_group', it['issue_id'], gg))
        for c in it['affected_course_codes']:
            if c not in codes: ok = False; bad.append((cid, 'issue_course', it['issue_id'], c))
chk('referential_integrity', ok, str(bad[:10]))

# 4 numeric fields & missing remain null & no semester fields
numok = True; nb = []
raw_all = ''
for f, d in data.items(): raw_all += open(f, encoding='utf-8').read()
chk('no_semester_fields', not re.search(r'"(semester|recommended_semester|academic_year|study_year)"', raw_all), '')
for cid, d in cur.items():
    for m in d['course_memberships']:
        for k in ('credits_total', 'credits_theory', 'credits_practice'):
            v = m[k]
            if v is not None and (not isinstance(v, (int, float)) or v < 0): numok = False; nb.append((cid, m['course_code'], k, v))
        if m['credit_status'] == 'missing' and (m['credits_total'] is not None): numok = False; nb.append((cid, m['course_code'], 'missing_not_null'))
chk('numeric_fields_valid_and_missing_is_null', numok, str(nb[:5]))

# 5 independent re-parse of course codes: each code in source rows must appear as membership, and vice versa
def src_codes(fn):
    L = unicodedata.normalize('NFC', open(os.path.join(SRC, fn), encoding='utf-8').read()).replace('\r', '').split('\n')
    codes = set(); rows = 0
    for i, l in enumerate(L):
        s = l.rstrip()
        m = re.match(r'^\d+\.?\t(%s)' % CODE, s) or re.match(r'^(%s)\t' % CODE, s)
        if m: codes.add(m.group(1)); rows += 1
        mm = re.match(r'^\d+\.?\t((?:PET0\d) (?:hoặc|Hoặc) (?:IEL0\d))', s)
        if mm: codes.update(re.findall(CODE, mm.group(1)))
        if re.fullmatch(r'\d+', s.strip()):
            nxt = [x.strip() for x in L[i + 1:i + 8] if x.strip()][:4]
            if nxt and re.fullmatch(r'PET0\d|IEL0\d', nxt[0]):
                codes.update(re.findall(CODE, ' '.join(nxt)))
    return codes
for cid, d in cur.items():
    sc = src_codes(d['program']['source_file'])
    mc = {m['course_code'] for m in d['course_memberships']}
    equiv = {e['old']['course_code'] for e in d['equivalence_rules']['code_mappings']} | {n['course_code'] for e in d['equivalence_rules']['code_mappings'] for n in e['new']}
    narrative = {m['course_code'] for m in d['course_memberships'] if all(o['source_kind'] == 'narrative_mention' for o in m['occurrences'])}
    missing_from_out = sc - mc - equiv
    extra_in_out = mc - sc - narrative
    chk('codes_roundtrip:' + cid, not missing_from_out and not extra_in_out, 'missing=%s extra=%s' % (sorted(missing_from_out), sorted(extra_in_out)))
    # raw_text contains code (no accidental changes)
    ok2 = all(m['course_code'] in o['source']['raw_text'] for m in d['course_memberships'] for o in m['occurrences'])
    chk('code_in_raw_text:' + cid, ok2, '')
    r = d['validation']['reconciliation']
    chk('reconciliation_ok:' + cid, r['status'] == 'ok' and not r['unclassified_nonblank_lines'], r['status'])

# 6 known cases
def mem(cid, code): return next((m for m in cur[cid]['course_memberships'] if m['course_code'] == code), None)
def req(cid, suffix): return next((r for r in cur[cid]['requirements'] if r['requirement_id'].endswith(suffix)), None)
k = 'ky-thuat-phan-mem'
chk('KTPM_general_43_preserved', next(g for g in cur[k]['knowledge_groups'] if g['group_id'] == 'general')['declared_credits'] == 43 and 'không kể' in ' '.join(next(g for g in cur[k]['knowledge_groups'] if g['group_id'] == 'general')['intro_text']), '')
fg = {g['group_id']: g for g in cur[k]['knowledge_groups']}
chk('KTPM_foundation_49_41_8', (fg['foundation']['declared_credits'], fg['foundation_required']['declared_credits'], fg['foundation_elective']['declared_credits']) == (49, 41, 8) and fg['foundation']['credit_check']['status'] == 'match' and fg['foundation_required']['credit_check']['status'] == 'match', '')
chk('KTPM_no_per_direction_min', all(fg[g]['declared_credits'] is None for g in fg if g.endswith('software_development') or g.endswith('game_development')), '')
chk('KTPM_specialized_16', req(k, 'credits:specialization_elective')['minimum_credits'] == 16, '')
chk('KTPM_PET_IEL_choose_one', req(k, 'choose_one:pet01_iel01')['requirement_type'] == 'choose_one_course' and req(k, 'choose_one:pet02_iel02') is not None and mem(k, 'PET01')['course_type'] == 'conditional', '')
chk('KTPM_MM225_missing_null', mem(k, 'MM225')['credits_total'] is None and mem(k, 'MM225')['credit_status'] == 'missing', '')
chk('KTPM_three_pathways', [p['pathway_id'] for p in cur[k]['graduation_pathways']['pathways']] == ['thesis', 'enterprise_project', 'project_and_seminar'] and cur[k]['graduation_pathways']['mode'] == 'choose_one_pathway', '')
chk('KTPM_STT_range_conflict_reported', any(i['severity'] == 'HIGH' and 'SE409' in i['affected_course_codes'] for i in cur[k]['issues']) and mem(k, 'SE409') is not None, '')
h = 'he-thong-thong-tin'
hg = {g['group_id']: g for g in cur[h]['knowledge_groups']}
chk('HTTT_general_45', hg['general_education']['declared_credits'] == 45 and hg['general_education']['credit_check']['status'] == 'match', '')
chk('HTTT_CN_15_preserved_75_computed', hg['specialized']['declared_credits'] == 15 and hg['specialized']['credit_check']['expected_with_children'] == 75 and hg['specialized']['credit_check']['status'] == 'mismatch' and req(h, 'credits:specialized')['minimum_credits'] == 15 and req(h, 'credits:specialized')['verification_status'] == 'needs_review', '')
hp = cur[h]['graduation_pathways']['pathways']
chk('HTTT_IS401_IS503_alternatives', [p['required_course_codes'] for p in hp[:2]] == [['IS401'], ['IS503']] and cur[h]['graduation_pathways']['mode'] == 'choose_one_pathway', '')
chk('HTTT_summary_no_double_membership', len([m for m in cur[h]['course_memberships'] if m['course_code'] == 'IS401']) == 1 and any(o['source_kind'] == 'summary_listing' for o in mem(h, 'IS401')['occurrences']), '')
chk('HTTT_free_elective_7_kept', hg['free_elective']['declared_credits'] == 7 and hg['free_elective']['credit_check']['status'] == 'pool_insufficient', '')
t = 'truyen-thong-da-phuong-tien'
chk('TTDPT_32_vs_28_flagged', any(i['severity'] == 'HIGH' and '28' in i['description'] for i in cur[t]['issues']) and cur[t]['totals']['declared_program_total'] == 120, '')
chk('TTDPT_MM222_mismatch_preserved', mem(t, 'MM222')['credits_total'] == 4 and mem(t, 'MM222')['credits_practice'] == 0 and any('MM222' in i['affected_course_codes'] for i in cur[t]['issues']), '')
# every course that is only elective is not compulsory
for cid, d in cur.items():
    for g in d['knowledge_groups']:
        if g['structural_kind'] == 'pool':
            wrong = [m['course_code'] for m in d['course_memberships'] if g['group_id'] in m['group_ids'] and m['primary_group_id'] == g['group_id'] and m['course_type'] == 'compulsory']
            if wrong: chk('elective_pool_not_compulsory:%s:%s' % (cid, g['group_id']), False, str(wrong))
chk('no_elective_pool_marked_compulsory', not any((not r['passed']) and r['check'].startswith('elective_pool_not_compulsory') for r in res), '')
# unresolved contradictions remain flagged: every mismatch status has a HIGH/MEDIUM issue
fl = True
for cid, d in cur.items():
    for g in d['knowledge_groups']:
        st = g['credit_check'].get('status')
        if st in ('mismatch', 'match_only_if_inferred_children_included'):
            if not any(g['group_id'] in i['affected_group_ids'] for i in d['issues']): fl = False
chk('contradictions_have_issues', fl, '')
# source_traceability has evidence for every requirement
tr = data[OUT + '/review/source-traceability.json']
ev = {e['requirement_id']: e for e in tr['rule_evidence'] if 'requirement_id' in e}
allreq = [r['requirement_id'] for d in cur.values() for r in d['requirements']]
noev = [r for r in allreq if r not in ev or (ev[r]['source'] is None and not any(x in r for x in ('electives_do_not_split', 'quantum_required'))) ]
chk('every_requirement_has_traceability_entry', all(r in ev for r in allreq), 'no source: %s' % [r for r in allreq if ev.get(r, {}).get('source') is None][:10])
# declared evidence: declared numbers appear in evidence text (non-derived)
miss = []
for e in tr['group_declared_credit_evidence']:
    if e['basis'] in ('derived_sum_4_plus_6', 'table_row_credits', 'table_total_row', 'placeholder_row_credits', 'heading_row_credits', 'section_text'): continue
    txt = ' '.join(x['text'] for x in e['evidence'])
    nums = [int(x) for x in re.findall(r'\d+', txt)]
    if e['declared_credits'] not in nums: miss.append((e['curriculum_id'], e['group_id'], e['declared_credits']))
chk('declared_numbers_found_in_evidence_text', not miss, str(miss[:10]))
passed = sum(1 for r in res if r['passed'])
summary = dict(schema_version='1.0', total_checks=len(res), passed=passed, failed=len(res) - passed, all_passed=(passed == len(res)),
               note='Các kiểm tra này thực sự đã chạy (validate.py) trên JSON đã sinh và file nguồn.', checks=res)
os.makedirs(OUT + '/validation', exist_ok=True)
json.dump(summary, open(OUT + '/validation/validation-summary.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('checks', len(res), 'passed', passed)
for r in res:
    if not r['passed']: print('FAIL', r['check'], r['detail'][:300])
