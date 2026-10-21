# -*- coding: utf-8 -*-
from p3_analysis import *
import json

SEV_ORDER = {'CRITICAL': 0, 'HIGH': 1, 'MEDIUM': 2, 'LOW': 3}
ALL_ISSUES = []

def find(cur, sub, start=1):
    for i in range(start - 1, len(cur['lines'])):
        if sub in ws(cur['lines'][i]): return i + 1
    return None

def S(cur, a, b=None, text=None):
    b = b or a
    raw = text if text is not None else '\n'.join(cur['lines'][k - 1].rstrip() for k in range(a, b + 1) if cur['lines'][k - 1].strip())
    return dict(file=cur['source_file'], line_start=a, line_end=b, raw_text=raw)

def add_issue(cur, sev, cat, title, desc, lines=None, codes=None, groups=None, causes=None, action='', status='needs_human_verification', blocks=None, excerpts=None):
    cur.setdefault('issues', [])
    n = len(cur['issues']) + 1
    ex = excerpts if excerpts is not None else [dict(line=l, text=ws(cur['lines'][l - 1])) for l in (lines or []) if l]
    mc = {m['course_code'] for m in cur['members']}
    ext_codes = sorted({c for c in (codes or []) if c not in mc}); codes = [c for c in (codes or []) if c in mc]
    it = dict(issue_id='ISS-%s-%03d' % (cur['short'], n), severity=sev, category=cat, curriculum_id=cur['curriculum_id'], source_file=cur['source_file'],
              title=title, description=desc, source_excerpts=ex, affected_course_codes=sorted(set(codes)), referenced_course_codes_not_in_curriculum_membership=ext_codes, affected_group_ids=groups or [],
              possible_causes_unverified=causes or [], suggested_action=action, resolution_status=status,
              blocks=blocks or ['none'])
    if not it['suggested_action']: it['suggested_action'] = 'Đối chiếu với tài liệu chương trình đào tạo chính thức của Trường rồi cập nhật.' if it['resolution_status'] == 'needs_human_verification' else 'Không cần hành động.'
    cur['issues'].append(it); return it

def R(cur, rid, rtype, **kw):
    r = dict(requirement_id='%s:req:%s' % (cur['curriculum_id'], rid), requirement_type=rtype, curriculum_id=cur['curriculum_id'])
    r.update(kw); r.setdefault('verification_status', 'source_supported'); r.setdefault('issue_ids', [])
    cur.setdefault('reqs', []).append(r); return r

def codes_in(cur, gid, with_desc=True):
    gids = [gid] + (descendants(cur, gid) if with_desc else [])
    seen = OrderedDict()
    for o in cur['occ']:
        if o['group_id'] in gids and o['source_kind'] == 'table_row': seen[o['course_code']] = 1
    return list(seen)

def gtext(cur, gid):
    g = cur['groups'][gid]
    ls = sorted(set(l for l in g['evidence_lines'] if l))
    return '\n'.join(cur['lines'][l - 1].rstrip() for l in ls if cur['lines'][l - 1].strip()), (ls[0] if ls else g['source_line']), (ls[-1] if ls else g['source_line'])

# ============================================================ cross-program

def cross_program(curs):
    byc = OrderedDict()
    for c in curs:
        for o in c['occ']:
            byc.setdefault(o['course_code'], []).append((c, o))
    courses = []; name_conf = []; credit_conf = []; type_diff = []
    for code, lst in sorted(byc.items()):
        names = OrderedDict()
        for c, o in lst:
            nm = o['course_name']
            if o.get('name_derived_from_paired_label') or not nm: key = nm
            names.setdefault(nm, dict(name=nm, count=0, curricula=[]))
            names[nm]['count'] += 1
            if c['short'] not in names[nm]['curricula']: names[nm]['curricula'].append(c['short'])
        nl = list(names.values())
        keys = {re.sub(r'[\u2010-\u2015]', '-', ws(n['name']).casefold()) for n in nl if n['name']}
        if len(nl) == 1: ncs = 'identical'
        elif len(keys) == 1: ncs = 'case_whitespace_or_dash_only'
        else: ncs = 'different_text'
        canon = sorted(nl, key=lambda n: (-n['count'], -len(n['curricula']), n['name'] or ''))[0]['name']
        prof = OrderedDict()
        for c, o in lst:
            if o['source_kind'] == 'table_row' and o['credit_status'] in ('ok', 'partial_total_only', 'special_separate'):
                k = (o['credits_total'], o['credits_theory'], o['credits_practice'], o.get('credit_scope', 'course'), o['credit_status'])
                prof.setdefault(k, dict(credits_total=k[0], credits_theory=k[1], credits_practice=k[2], credit_scope=k[3], credit_status=k[4], curricula=[]))
                if c['short'] not in prof[k]['curricula']: prof[k]['curricula'].append(c['short'])
            elif o['source_kind'] != 'table_row' and o['credits_total'] is not None:
                k = (o['credits_total'], o['credits_theory'], o['credits_practice'], 'course', o['credit_status'] + '/' + o['source_kind'])
                prof.setdefault(k, dict(credits_total=k[0], credits_theory=k[1], credits_practice=k[2], credit_scope='course', credit_status=k[4], curricula=[]))
                if c['short'] not in prof[k]['curricula']: prof[k]['curricula'].append(c['short'])
        pl = list(prof.values())
        totals = {p['credits_total'] for p in pl if p['credits_total'] is not None and p['credit_scope'] == 'course'}
        full = {(p['credits_total'], p['credits_theory'], p['credits_practice']) for p in pl if p['credit_status'] == 'ok' and p['credit_scope'] == 'course'}
        ccs = 'consistent'
        if len(totals) > 1: ccs = 'total_credits_conflict'
        elif len(full) > 1: ccs = 'theory_practice_split_conflict'
        elif not pl: ccs = 'no_credit_data'
        types = OrderedDict()
        for c, o in lst:
            if o['source_kind'] == 'table_row': types.setdefault(c['short'], set()).add(o['course_type'])
        types_s = {k: sorted(v) for k, v in types.items()}
        tv = len({tuple(v) for v in types_s.values()}) > 1
        missing_in = [c['short'] for c, o in lst if o['credit_status'] == 'missing']
        courses.append(dict(
            course_code=code, proposed_canonical_name=canon, canonical_name_basis='most_frequent_observed_name_not_authoritative',
            observed_names=nl, name_conflict_status=ncs, observed_credit_profiles=pl, credit_conflict_status=ccs,
            programs=sorted({c['curriculum_id'] for c, o in lst}), program_short_codes=sorted({c['short'] for c, o in lst}),
            course_type_by_program=types_s, course_type_differs_across_programs=tv,
            missing_credit_in_programs=missing_in))
        if ncs != 'identical': name_conf.append(dict(course_code=code, status=ncs, observed_names=nl))
        if ccs not in ('consistent', 'no_credit_data'): credit_conf.append(dict(course_code=code, status=ccs, observed_credit_profiles=pl))
        if tv: type_diff.append(dict(course_code=code, type_by_program=types_s))
    # same name, different codes
    nm2codes = {}
    for k in courses:
        for n in k['observed_names']:
            if n['name'] and not any(len(re.findall(CODE, n['name'])) for _ in [0]) and ' hoặc ' not in n['name']:
                nm2codes.setdefault(ws(n['name']).casefold(), {}).setdefault(k['course_code'], n['curricula'])
    same_name = [dict(name_casefold=k, codes=v) for k, v in sorted(nm2codes.items()) if len(v) > 1]
    # superseded codes
    old2new = {}
    for c in curs:
        for e in c['equivalences']:
            old2new.setdefault(e['old']['course_code'], dict(old_name=e['old']['course_name'], new=e['new'], declared_in=[]))['declared_in'].append(c['short'])
    sup = []
    for old, d in old2new.items():
        users = [dict(curriculum=c['short'], occurrence_lines=[o['source']['line_start'] for o in c['occ'] if o['course_code'] == old]) for c in curs if any(o['course_code'] == old for o in c['occ'])]
        if users: sup.append(dict(old_code=old, **d, still_listed_in=users, status='unverified_applicability_across_curricula'))
    # missing credits that exist elsewhere
    miss = []
    kmap = {k['course_code']: k for k in courses}
    for k in courses:
        if k['missing_credit_in_programs']:
            miss.append(dict(course_code=k['course_code'], missing_in=k['missing_credit_in_programs'],
                             values_seen_in_other_programs=[p for p in k['observed_credit_profiles']],
                             note='Giá trị ở chương trình khác chỉ để người duyệt tham khảo; KHÔNG được dùng để điền thay thế.'))
    return courses, dict(name_conflicts=name_conf, credit_conflicts=credit_conf, course_type_differences_informational=type_diff,
                         same_name_different_codes=same_name, superseded_code_references=sup, missing_credit_values_seen_elsewhere=miss)

# ============================================================ per-curriculum build

def build_cur(cur):
    G = cur['groups']; short = cur['short']; fmt = cur['fmt']
    cur['issues'] = []; cur['reqs'] = []; cur['pathways'] = []
    # ---------- aggregated generic issues
    inf = [m for m in cur['members'] if m['classification_basis'] == 'inferred_from_structure']
    if inf:
        add_issue(cur, 'LOW', 'classification', 'Phân loại bắt buộc được suy ra từ cấu trúc nguồn',
                  '%d môn không có nhãn "Bắt buộc/Tự chọn" trong nguồn; được gán course_type theo khối chứa chúng (classification_basis = inferred_from_structure). Với các khối đại cương, tổng tín chỉ khai báo trùng với tổng tín chỉ liệt kê nên suy luận có cơ sở số học.' % len(inf),
                  codes=[m['course_code'] for m in inf], groups=sorted({m['primary_group_id'] for m in inf}),
                  action='Xác nhận phân loại khi review; MyUIT nên coi các bản ghi này là provisional.', status='needs_human_verification')
    unk = [m for m in cur['members'] if m['course_type'] == 'unknown']
    if unk:
        add_issue(cur, 'LOW' if all(m['primary_group_id'] == 'graduation_summary' for m in unk) else 'MEDIUM', 'classification', 'Môn không có phân loại trong nguồn (unknown)', 'Các môn sau không có nhãn loại môn và nằm trong nhóm không cho phép suy luận an toàn.',
                  codes=[m['course_code'] for m in unk], groups=sorted({m['primary_group_id'] for m in unk}), action='Xác nhận với nguồn chính thức.')
    # row-level
    for r in cur['row_checks']:
        if r['kind'] == 'tc_ne_lt_plus_th':
            add_issue(cur, 'MEDIUM', 'credit_integrity', 'TC khác LT + TH: %s' % r['course_code'],
                      'Dòng %s có TC=%s, LT=%s, TH=%s nên TC ≠ LT+TH. Giữ nguyên cả ba giá trị gốc, không tự sửa.' % (r['course_code'], r['tc'], r['lt'], r['th']),
                      lines=[r['line']], codes=[r['course_code']], causes=['Lỗi nhập liệu ở LT/TH hoặc TC', 'Môn có quy ước tín chỉ đặc biệt (ví dụ giờ tự học)'], action='Đối chiếu với đề cương chính thức.', blocks=['credit_lt_th_split_only'])
        elif r['kind'] == 'credit_missing':
            add_issue(cur, 'MEDIUM', 'missing_credits', 'Thiếu tín chỉ: %s' % r['course_code'], 'Dòng nguồn không có giá trị TC/LT/TH. Giữ null, credit_status = "missing"; không suy ra từ môn khác.',
                      lines=[r['line']], codes=[r['course_code']], action='Bổ sung tín chỉ từ nguồn chính thức.', blocks=['credit_totals_involving_this_course'])
    # group sum checks
    for k in cur['checks']:
        g = G[k['group_id']]
        if k.get('status') == 'mismatch':
            e = k['expected_with_children']; d = k['declared']
            sev = 'HIGH'
            cuc = [o['course_code'] for o in cur['occ'] if o['group_id'] == k['group_id'] and o['source_kind'] == 'table_row']
            add_issue(cur, sev, 'credit_declared_vs_listed', 'Nhóm “%s”: khai báo %s TC nhưng tổng liệt kê %s TC' % (g['name'], d, e),
                      'Nguồn khai báo "%s" yêu cầu %s TC; các môn Bắt buộc trong khối cộng lại được %s TC. Giữ nguyên giá trị khai báo (%s), ghi riêng giá trị tính toán (%s); khối này KHÔNG được dùng làm quy tắc hoàn thành đã xác minh.' % (g['name'], d, e, d, e),
                      lines=[g['source_line']], codes=cuc, groups=[k['group_id']],
                      causes=['Số khai báo trong tiêu đề là số lỗi thời hoặc gõ sai', 'Danh sách trộn nhiều hướng/nhóm nhưng toàn bộ bị gắn nhãn "Bắt buộc"', 'Lỗi khi trích xuất cột "Loại"', 'Một phần tín chỉ nằm ở khối khác không có trong file'],
                      action='Đối chiếu với văn bản chương trình đào tạo chính thức trước khi dùng khối này để tính tiến độ.', blocks=['block_completion_calculation', 'program_total_credits'])
        elif k.get('status') == 'match_only_if_inferred_children_included':
            add_issue(cur, 'MEDIUM', 'credit_declared_vs_listed', 'Nhóm “%s”: tổng khai báo chỉ khớp nếu các nhóm tự chọn con được tính vào' % g['name'],
                      'Khai báo %s TC; các môn Bắt buộc liệt kê chỉ có %s TC; chênh lệch bằng đúng tổng yêu cầu tối thiểu của các nhóm "(nhóm n)" ngay sau đó (%s TC). Đây là giả thuyết khớp số học, nguồn không nói rõ các nhóm này nằm trong khối.' % (g['name'], k['expected_without_inferred_children'], k['expected_with_children'] - k['expected_without_inferred_children']),
                      lines=[g['source_line']], groups=[k['group_id']], causes=['Các nhóm (nhóm n) là thành phần của khối (parent_inferred = true)'], action='Xác nhận cấu trúc cha-con.', blocks=['block_completion_calculation'])
        elif k.get('status') == 'no_courses_listed':
            add_issue(cur, 'MEDIUM', 'completeness', 'Nhóm “%s” yêu cầu %s TC nhưng không liệt kê môn nào' % (g['name'], k['declared']),
                      'Yêu cầu tối thiểu được giữ nguyên; tập môn đủ điều kiện chưa xác định trong nguồn.', lines=[g['source_line']], groups=[k['group_id']], action='Bổ sung danh mục tự chọn tự do nếu có.', blocks=['eligible_course_list'])
        elif k.get('status') == 'pool_insufficient':
            add_issue(cur, 'MEDIUM', 'completeness', 'Nhóm “%s” yêu cầu %s TC nhưng danh sách chỉ có %s TC' % (g['name'], k['declared'], k['pool_distinct_credits']),
                      'Danh sách liệt kê chỉ là ví dụ/gợi ý; yêu cầu tối thiểu được giữ riêng, không coi danh sách là toàn bộ tập môn hợp lệ.', lines=[g['source_line']], groups=[k['group_id']],
                      codes=codes_in(cur, k['group_id']), action='Xác nhận tập môn tự chọn tự do hợp lệ (có thể gồm môn của chương trình khác).', blocks=['eligible_course_list'])
        elif k.get('status') == 'pathway_listed_sum_differs' and G[k['group_id']]['kind'] == 'pathway':
            pass
        if k.get('total_row') and not k.get('total_row_matches_declared'):
            add_issue(cur, 'MEDIUM', 'credit_declared_vs_listed', 'Dòng "Tổng số tín chỉ" không khớp khai báo khối', 'Tổng khai báo trong bảng khác số khai báo ở tiêu đề.', lines=[k['total_row']['line']], groups=[k['group_id']])
        if k.get('total_row_lt_th_computed') and k['total_row_lt_th_computed'] != k['total_row_lt_th_declared']:
            add_issue(cur, 'LOW', 'credit_declared_vs_listed', 'LT/TH tổng khác dòng tổng', 'LT/TH tính được %s khác khai báo %s.' % (k['total_row_lt_th_computed'], k['total_row_lt_th_declared']), lines=[k['total_row']['line']], groups=[k['group_id']])
    # duplicates within curriculum
    dups = [m for m in cur['members'] if len([o for o in m['occurrences'] if o['source_kind'] == 'table_row']) > 1]
    if dups:
        add_issue(cur, 'LOW', 'duplicates', '%d mã môn xuất hiện nhiều lần trong cùng chương trình' % len(dups),
                  'Mỗi mã môn chỉ có MỘT course_membership; mọi lần xuất hiện được giữ trong occurrences (kèm nhóm và dòng nguồn). Không tính trùng tín chỉ.',
                  codes=[m['course_code'] for m in dups], groups=sorted({g for m in dups for g in m['group_ids']}), status='normalized_safe',
                  excerpts=[dict(course_code=m['course_code'], lines=[o['source']['line_start'] for o in m['occurrences']], groups=m['group_ids']) for m in dups])
    sdups = [o for o in cur['occ'] if o.get('duplicate_of_occurrence')]
    if sdups:
        add_issue(cur, 'LOW', 'duplicates', 'Bảng tổng hợp mục 3.5 lặp lại %d môn đã có ở khối khác' % len(sdups),
                  'Các dòng 3.5 được lưu như occurrence role summary_listing, không tạo membership mới và không cộng tín chỉ lần hai.', codes=[o['course_code'] for o in sdups], status='normalized_safe',
                  excerpts=[dict(course_code=o['course_code'], line=o['source']['line_start']) for o in sdups])
    # ---------- format-specific
    if fmt == 'A':
        add_issue(cur, 'LOW', 'structure', 'Ký hiệu khối (ĐC/CN/CSN/TTTN/KLTN) được diễn giải theo ngữ cảnh', 'Nguồn không giải nghĩa viết tắt. Giữ original_name; tên đầy đủ là suy diễn từ ngữ cảnh (đại cương, chuyên ngành, cơ sở ngành, thực tập tốt nghiệp, khóa luận tốt nghiệp).', status='normalized_safe')
        if 'graduation_summary' in G:
            sm = [o for o in cur['occ'] if o['group_id'] == 'graduation_summary']
            new = [o for o in sm if not o.get('duplicate_of_occurrence')]
            add_issue(cur, 'MEDIUM', 'graduation', 'Bảng 3.5 "Khối kiến thức tốt nghiệp" không có loại môn / quy tắc chọn',
                      'Mục 3.5 liệt kê %d môn (%d môn không xuất hiện ở khối khác: %s) chỉ gồm mã, tên, TC. Nguồn không nói đây là chuyên đề, đồ án hay lựa chọn nào; đường tốt nghiệp "Đồ án + chuyên đề" không được nêu thành quy tắc.' % (len(sm), len(new), ', '.join(o['course_code'] for o in new)),
                      lines=[G['graduation_summary']['source_line']], codes=[o['course_code'] for o in new], groups=['graduation_summary'],
                      causes=['Bảng tổng hợp gồm đường Khóa luận, Đồ án doanh nghiệp và đường Đồ án + chuyên đề', 'Danh sách chuyên đề gợi ý'], action='Xác nhận quy tắc tốt nghiệp từ tài liệu chương trình.', blocks=['graduation_pathway_c_calculation'])
        add_issue(cur, 'MEDIUM', 'graduation', 'Quan hệ lựa chọn giữa KLTN và Đồ án tốt nghiệp tại doanh nghiệp chỉ được suy ra', 'Hai khối cùng yêu cầu 10 TC, đều gán "Tự chọn"; nguồn không nêu rõ "chọn một". Được mô hình hóa là choose_one_pathway với verification_status = inferred_needs_review, KHÔNG cộng cả hai.',
                  groups=['graduation_thesis', 'graduation_enterprise_project'], action='Xác nhận quy chế tốt nghiệp.', blocks=['graduation_pathway_selection'])
        if 'internship' not in G:
            add_issue(cur, 'LOW', 'completeness', 'Nguồn không có khối thực tập tốt nghiệp bắt buộc (TTTN)', 'File không có khối TTTN; môn thực tập (nếu có) chỉ xuất hiện trong danh mục tự chọn tự do.', codes=[m['course_code'] for m in cur['members'] if 'Thực tập' in (m['course_name'] or '')])
        if any(G[g]['parent_inferred'] for g in G):
            ids = [g for g in G if G[g]['parent_inferred']]
            add_issue(cur, 'LOW', 'structure', 'Quan hệ cha-con của nhóm "(nhóm n)" được suy ra', 'Nguồn chỉ liệt kê các nhóm tách riêng; parent_group_id được gán theo khớp số học và ngữ cảnh (parent_inferred = true).', groups=ids, status='normalized_safe')
    if short == 'HTTT':
        ln = G['specialized']['source_line']
        add_issue(cur, 'MEDIUM', 'structure', 'Khối CN trộn nhiều nhóm nội dung (CNTT y tế, dữ liệu, ERP, web) cùng nhãn Bắt buộc',
                  'Danh sách 22 môn gồm nhóm y tế (IS344–IS349, IS360–IS362, IS345, DS312), dữ liệu (IS217, IS211, IS252, IS403, IS405) và các môn khác. Quan sát cấu trúc, không kết luận nguyên nhân.', lines=[ln], groups=['specialized'], codes=codes_in(cur, 'specialized'))
    if short == 'TMDT':
        pass
    if short in ('KTMT', 'TKVM'):
        add_issue(cur, 'LOW', 'structure', 'Chỉ có "Chuyên ngành (nhóm 1)"', 'Nhãn "nhóm 1" gợi ý có nhóm khác nhưng nguồn chỉ có một nhóm.', groups=['specialized_elective_group_1'])
    if short in ('TTNT', 'KHMT'):
        add_issue(cur, 'LOW', 'structure', 'Môn Trí tuệ nhân tạo/Máy học có loại khác nhau giữa các chương trình', 'Ví dụ CS106, CS114 là Bắt buộc ở TTNT nhưng Tự chọn ở KHMT: sai khác hợp lệ giữa chương trình, được giữ theo từng chương trình.', status='informational')
    if short in ('KHDL', 'CNTT'):
        ln = find(cur, 'Hai giá trị X và Y')
        add_issue(cur, 'MEDIUM', 'missing_rule', 'Công thức ràng buộc X và Y bị thiếu trong nguồn', 'Văn bản nói "Hai giá trị X và Y phải thoả mãn công thức sau:" nhưng không có công thức. Số tối thiểu 6.4.2.2 và tự chọn tự do 6.4.2.3 vẫn được ghi theo nguồn (%s). Không suy công thức.' % ('24 + 6 = 30' if short == 'KHDL' else '14 + 6 = 20'),
                  lines=[ln], groups=['specialization'], blocks=['specialization_xy_relation'])
        R(cur, 'xy_formula', 'unresolved_requirement', scope_group_id='specialization', description='Công thức ràng buộc X (chuyên ngành tự chọn) và Y (tự chọn tự do) bị thiếu trong nguồn.', source=S(cur, ln), verification_status='unresolved',
          observed_consistency='declared_minimum_electives + declared_free_electives = declared_specialization_total (số học khớp)')
        e = cur['equivalences']
        add_issue(cur, 'LOW', 'structure', 'Bảng quy đổi mục 6.6 (%d dòng) lưu riêng, không tạo membership' % len(e), 'Các mã cũ chỉ nằm trong equivalence_rules; việc áp dụng cho khóa nào chưa được xác minh.', lines=[x['line_start'] for x in e][:1], status='normalized_safe')
    if short == 'KHDL':
        ln = find(cur, 'Công nhận tương đương các môn Anh văn')
        add_issue(cur, 'LOW', 'structure', 'Dòng 8 của bảng quy đổi chứa quy tắc Anh văn dạng văn bản', 'Dòng số 8 trống mã; nội dung Anh văn nằm trong đoạn văn kế tiếp. Đã trích thành language_rules, giữ nguyên văn bản.', lines=[ln - 1, ln], status='normalized_safe')
        add_issue(cur, 'LOW', 'duplicates', 'Môn xuất hiện ở nhiều nhóm tự chọn chuyên ngành', 'DS304, DS104, DS322, DS318, DS317, IE403, DS204, DS207 được liệt kê ở hai nhóm; đã gộp một membership, giữ cả hai occurrence. Không có yêu cầu tối thiểu riêng cho từng nhóm.', groups=['specialization_elective'], status='normalized_safe')
    if short == 'CNTT':
        add_issue(cur, 'LOW', 'structure', 'Một số ánh xạ quy đổi có nội dung khác nhau về ngữ nghĩa', 'Ví dụ IE101 (Cơ sở hạ tầng công nghệ thông tin) → IE109 (Quản lý dự án); IE224 → IE313. Giữ nguyên như nguồn, chưa xác minh.', lines=[find(cur, 'IE101')], codes=['IE101', 'IE109'], status='informational')
    if short == 'KTPM':
        l_para = find(cur, 'có STT từ 2 đến 5'); l_tab = find(cur, 'SE409')
        add_issue(cur, 'HIGH', 'graduation', 'Đoạn văn nói chuyên đề tốt nghiệp có STT từ 2 đến 5 nhưng bảng có STT 2 đến 6',
                  'Đoạn mô tả: "STT từ 2 đến 5" (SE400, SE406, SE407, SE408). Bảng có thêm STT 6 = SE409 (Phát triển dự án Game). Giữ nguyên cả đoạn văn và toàn bộ bảng; không xóa SE409.',
                  lines=[l_para, l_tab], codes=['SE400', 'SE406', 'SE407', 'SE408', 'SE409'], groups=['pathway_project_seminar'],
                  causes=['Bảng được bổ sung SE409 sau khi đoạn văn viết', 'Đoạn văn lỗi thời', 'SE409 cố ý bị loại khỏi danh sách chuyên đề'], action='Xác nhận SE409 có được tính là chuyên đề tốt nghiệp không.', blocks=['graduation_pathway_c_eligible_courses'])
        add_issue(cur, 'MEDIUM', 'classification', 'SE503 "Đồ án" (2 TC) trong "Nhóm các môn học đồ án" không có quy tắc', 'Nguồn không nói môn này bắt buộc hay tự chọn và không nằm trong các đường tốt nghiệp.', lines=[find(cur, 'SE503')], codes=['SE503'], groups=['graduation_project_group'], blocks=['graduation_total_credits'])
        add_issue(cur, 'LOW', 'structure', 'Dòng "Tự chọn tự do" là placeholder (* * )', 'Dòng có "*" ở cột LT/TH. Chuyển thành yêu cầu tối thiểu 6 TC; "*" không phải 0.', lines=[find(cur, 'Tự chọn tự do\t6') or find(cur, 'Tự chọn tự do')], groups=['free_elective'], status='normalized_safe')
        add_issue(cur, 'LOW', 'completeness', 'Danh sách tự chọn chuyên ngành/cơ sở ngành mở (“hoặc các môn do Khoa đề nghị”)', 'Tập môn đủ điều kiện không đóng hoàn toàn.', groups=['specialization_elective'], status='informational')
        add_issue(cur, 'LOW', 'graduation', 'Điều kiện KLTN/Đồ án doanh nghiệp tham chiếu quy chế của Trường', '"đủ điều kiện theo quy chế" là tham chiếu ngoài; không tính toán. Có ghi chú tối đa 2 SV/đề tài (KLTN), 1 SV/đề tài (ĐA doanh nghiệp).', groups=['pathway_thesis', 'pathway_enterprise_project'], status='informational')
    if short in ('MMTTTDL', 'ATTT'):
        add_issue(cur, 'LOW', 'structure', 'Dòng chuyên đề tốt nghiệp không có mã môn (placeholder)', 'Dòng "2 — Chuyên đề tốt nghiệp tự chọn" không có mã/TC; lưu trong placeholders, không phải môn học.', lines=[find(cur, 'Chuyên đề tốt nghiệp tự chọn')], status='normalized_safe')
        add_issue(cur, 'LOW', 'naming', 'Tên khối "Đồ án thực tập tại doanh nghiệp" khác tên môn NT506 "Đồ án tốt nghiệp tại doanh nghiệp"', 'Giữ nguyên cả hai tên.', lines=[find(cur, 'Đồ án thực tập tại doanh nghiệp')], codes=['NT506'], status='informational')
        add_issue(cur, 'MEDIUM', 'graduation', 'Số tín chỉ chuyên đề tốt nghiệp suy ra từ "10 TC − NT508 (6 TC)"', 'Nguồn nói nhóm chuyên đề tốt nghiệp là 10 TC gồm NT508 (6) + chuyên đề tự chọn; số 4 TC của phần chuyên đề là suy diễn số học, các môn gợi ý đều 4 TC.', groups=['pathway_project_seminar'], codes=['NT508'], blocks=['graduation_pathway_c_calculation'])
        add_issue(cur, 'LOW', 'structure', 'Nhóm tự chọn dùng chữ "Để để" (lỗi gõ) và tham chiếu mục không có trong file', 'Giữ nguyên văn bản gốc.', lines=[find(cur, 'Để để')], status='informational')
        add_issue(cur, 'LOW', 'classification', 'Môn NT114, NT215 trong "Thực tập doanh nghiệp, đồ án" không có nhãn loại', 'Phân loại bắt buộc là suy luận từ tiêu đề nhóm.', codes=['NT114', 'NT215'], status='needs_human_verification')
    if short == 'MMTTTDL':
        add_issue(cur, 'MEDIUM', 'elective_rule', 'Yêu cầu chuyên ngành: "4 môn (12TC)" nhưng NT549 có 4 TC', 'Có 14 môn 3 TC và NT549 (4 TC). Nếu chọn NT549 thì 4 môn = 13 TC. Giữ cả hai ràng buộc (4 môn, 12 TC) ở dạng nguồn, không chọn một.', lines=[find(cur, 'Sinh viên chọn 4 môn')], codes=['NT549'], groups=['specialization'], blocks=['specialization_requirement_calculation'])
    if short == 'ATTT':
        add_issue(cur, 'MEDIUM', 'cohort_rule', 'NT140 và NT101 tương đương theo khóa', 'Khóa 2022 trở về trước có thể học NT140 (tương đương NT101); khóa 2023 trở đi bắt buộc NT140. NT101 không có trong bảng của file này.', lines=[find(cur, 'Lưu ý: Các khóa 2022')], codes=['NT140', 'NT101'], blocks=['equivalence_by_cohort'])
        add_issue(cur, 'LOW', 'structure', 'Nhóm tự chọn tham chiếu "mục 6.4.2" không có trong file', 'Giữ nguyên.', lines=[find(cur, 'mục 6.4.2')], status='informational')
    if short == 'TTDPT':
        l28 = find(cur, '28 tín chỉ môn chuyên ngành'); l32 = find(cur, 'tối thiểu 32 tín chỉ')
        add_issue(cur, 'HIGH', 'credit_declared_vs_listed', 'Yêu cầu chuyên ngành tự chọn: 32 TC ở mục 5.5 nhưng 28 TC ở mục 5.7', 'Mục 5.5 nói tích lũy tối thiểu 32 TC; mục 5.7 nói chuyên đề "không được tính trong 28 tín chỉ môn chuyên ngành tự chọn". Cộng các khối với 32 cho đúng 120 TC; với 28 chỉ 116.',
                  lines=[l32, l28], groups=['specialization_elective'], causes=['Con số 28 là phiên bản cũ', 'Con số 28 dành cho cách tính khác (chuyên đề tách riêng)'], action='Xác nhận số TC tối thiểu chuyên ngành tự chọn.', blocks=['specialization_elective_calculation', 'program_total_credits'])
        add_issue(cur, 'MEDIUM', 'elective_rule', 'Môn chuyên đề (Bảng 16) cũng nằm trong danh sách chuyên ngành tự chọn (Bảng 13)', '6 môn xuất hiện hai lần; nguồn nói môn đăng ký làm chuyên đề không tính vào chuyên ngành tự chọn. Một membership, hai occurrence; quy tắc không tính trùng được ghi thành special_requirement.', codes=['MM205', 'MM207', 'MM210', 'MM213', 'MM219', 'MM220'], groups=['specialization_elective', 'seminar_list'], blocks=['double_counting'])
        add_issue(cur, 'LOW', 'structure', 'Môn chuyên đề placeholder "MM***" (4 TC) không phải mã môn thật', 'Lưu trong placeholders.', lines=[find(cur, 'MM***')], status='normalized_safe')
        add_issue(cur, 'LOW', 'credit_integrity', 'MM225 có ký hiệu TH bất thường "1(1)*"', 'Đã đọc TH = 1, giữ raw trong credit_raw và credit_notes.', lines=[find(cur, 'MM225')], codes=['MM225'], status='normalized_safe')
        add_issue(cur, 'LOW', 'structure', 'Dòng "Tổng số tín chỉ 120" nằm cuối Bảng 15', 'Được ghi là tổng khai báo toàn chương trình (120). Tổng các khối cấp cao nhất cũng bằng 120.', lines=[find(cur, 'Tổng số tín chỉ\t\t120') or find(cur, 'Tổng số tín chỉ')], status='informational')
        add_issue(cur, 'LOW', 'naming', 'Tên nhóm đại cương khác nhau giữa đoạn mô tả và bảng; lỗi chính tả tiếng Anh', '“Khoa học xã hội – Kinh tế - Quản lý” vs “… – Nghệ thuật - …”; "Marketting", "Insdustry". Giữ nguyên.', status='informational')
        add_issue(cur, 'LOW', 'credit_integrity', 'Dòng Ngoại ngữ có cột phòng TN chứa văn bản mã môn', 'Đã bỏ qua cột đó, giữ raw_text.', status='normalized_safe')
        add_issue(cur, 'MEDIUM', 'cross_program', 'Hướng ngành chỉ là phân nhóm tổ chức', 'Nguồn không bắt buộc chọn một hướng; tối thiểu 32 TC áp dụng cho toàn danh sách.', groups=['specialization_elective'], status='informational')

    # ---------- requirement generation (declared groups)
    for gid, g in G.items():
        d = g['declared_credits']
        if d is None or g['role'] in ('pathway', 'seminar_list'): continue
        k = g['check']; kind = g['kind']
        txt, a, b = gtext(cur, gid)
        t = g['default_course_type']
        if kind == 'pool' or k.get('status') in ('no_courses_listed',):
            sem = 'free_elective_minimum' if t == 'free_elective' else ('elective_minimum' if t == 'elective' else 'declared_block_total')
        else: sem = 'declared_block_total'
        ver = 'source_supported'; notes = []
        if k.get('status') == 'mismatch': ver = 'needs_review'; notes.append('declared %s != listed/expected %s' % (d, k['expected_with_children']))
        if k.get('status') == 'match_only_if_inferred_children_included': ver = 'needs_review'; notes.append('khớp chỉ khi gộp nhóm con suy ra')
        r = R(cur, 'credits:' + gid, 'minimum_credits', scope_group_id=gid, semantics=sem, minimum_credits=d,
              declared_credits_basis=g['declared_credits_basis'], calculated_listed_credits=k.get('expected_with_children'), eligible_group_ids=([gid] + descendants(cur, gid)) if sem != 'declared_block_total' or kind == 'pool' else [gid],
              eligible_course_codes=codes_in(cur, gid) if sem != 'declared_block_total' else None,
              eligible_set_status=('none_listed' if k.get('status') == 'no_courses_listed' else ('incomplete_listing' if k.get('status') == 'pool_insufficient' else ('open_list_per_faculty' if g.get('open_list') else 'closed_in_source'))),
              source=S(cur, a, b, text=txt), verification_status=ver, notes=notes)
    # language slots -> choose_one_course
    for sl in cur['slots']:
        R(cur, 'choose_one:' + '_'.join(sl['codes']).lower(), 'choose_one_course', scope_group_id=sl['group_id'], options=[dict(course_code=c) for c in sl['codes']], credits_required=sl['credits'],
          credit_counting='one_slot_credit_not_summed_across_options', source=S(cur, sl['ln'], sl['ln_end']), source_combined_name=sl['combined_name'], notes=['Không phải hai môn bắt buộc độc lập; tên từng môn được tách theo vị trí từ nhãn ghép.'])
    # special courses
    sp = [m for m in cur['members'] if m['course_code'] in ('ME001', 'PE231', 'PE232')]
    if sp:
        R(cur, 'special_pe_defense', 'special_requirement', scope_course_codes=[m['course_code'] for m in sp],
          credit_as_stated={m['course_code']: (m['occurrences'][0]['credit_raw']['tc'] if m['credit_status'] == 'special_separate' else m['credits_total']) for m in sp},
          description='Giáo dục thể chất/quốc phòng được nguồn xử lý riêng ("Tính riêng" hoặc 0 TC). Theo dõi hoàn thành riêng; không bỏ qua; không dùng quy tắc GPA thông thường.',
          counts_toward_declared_block='not_established_in_source', gpa_exclusion='unresolved (không có trong nguồn)', source=S(cur, sp[0]['occurrences'][0]['source']['line_start']), verification_status='needs_review')
    # open-list notes
    # equivalence rules
    if cur['equivalences'] or cur['eq_rules']:
        R(cur, 'transition_equivalences', 'special_requirement', description='Quy tắc quy đổi/tương đương cho sinh viên các khóa cũ (xem equivalence_rules).', source=S(cur, G['transition_rules']['source_line']), verification_status='source_supported', notes=['Phạm vi áp dụng khóa chưa được xác minh với hệ thống đăng ký.'])
    return cur

def pathway_defs(cur):
    G = cur['groups']; short = cur['short']; P = []
    def pc(gid): return codes_in(cur, gid, False)
    def thesis(gid, conds=None, ver='source_supported', stat=None):
        return dict(pathway_id='thesis', label='Khóa luận tốt nghiệp', group_id=gid, required_course_codes=pc(gid), choose_courses=None, credits_required=G[gid]['declared_credits'], conditions=conds or [], source=S(cur, G[gid]['source_line']), verification_status=ver)
    def ent(gid, conds=None, ver='source_supported'):
        return dict(pathway_id='enterprise_project', label='Đồ án tốt nghiệp tại doanh nghiệp', group_id=gid, required_course_codes=pc(gid), choose_courses=None, credits_required=G[gid]['declared_credits'], conditions=conds or [], source=S(cur, G[gid]['source_line']), verification_status=ver)
    ext = lambda txt, ln: dict(type='external_regulation_reference', text=txt, computable=False, source=S(cur, ln))
    if cur['fmt'] == 'A':
        th = thesis('graduation_thesis', ver='inferred_needs_review'); en = ent('graduation_enterprise_project', ver='inferred_needs_review')
        sm = [o for o in cur['occ'] if o['group_id'] == 'graduation_summary']
        new = [o for o in sm if not o.get('duplicate_of_occurrence')]
        proj = [o['course_code'] for o in new if ws(o['course_name']) == 'Đồ án tốt nghiệp']
        others = [o['course_code'] for o in new if o['course_code'] not in proj]
        cand = dict(pathway_id='project_with_seminars_candidate', label='Đồ án tốt nghiệp + chuyên đề (ứng viên, chưa có quy tắc trong nguồn)', group_id='graduation_summary', required_course_codes=[], project_course_name_match=proj, candidate_course_codes=others,
                    choose_courses=None, credits_required=None, conditions=[], source=S(cur, G['graduation_summary']['source_line']), verification_status='unresolved',
                    notes=['Chỉ dựa trên tên môn "Đồ án tốt nghiệp" trong bảng 3.5; nguồn không nêu quy tắc.'])
        P = [th, en, cand]
        comp = [dict(group_id='internship', course_codes=pc('internship'), credits=G['internship']['declared_credits'], role='mandatory_companion')] if 'internship' in G else []
        return P, comp
    comp = []
    if short in ('KHDL', 'CNTT'):
        cond = [ext('Sinh viên đủ điều kiện làm Khóa luận tốt nghiệp theo quy chế của trường mới có thể đăng ký', find(cur, 'đủ điều kiện làm Khóa luận'))] if short == 'CNTT' else []
        P = [thesis('pathway_thesis', cond), dict(pathway_id='project_and_seminar', label='Chuyên đề tốt nghiệp (4 TC) + Đồ án tốt nghiệp (6 TC)', group_id='pathway_project_seminar', required_course_codes=pc('pathway_project_seminar'), choose_courses=None, credits_required=10, conditions=[], source=S(cur, G['pathway_project_seminar']['source_line'], G['pathway_project_seminar']['source_line'] + 3), verification_status='source_supported'), ent('pathway_enterprise_project')]
        comp = [dict(group_id='graduation_internship', course_codes=pc('graduation_internship'), credits=2, role='mandatory_companion')]
    elif short == 'TTDPT':
        sem = [o['course_code'] for o in cur['occ'] if o['group_id'] == 'seminar_list']
        P = [dict(pathway_id='project_and_seminar', label='Chuyên đề (4 TC) + Đồ án tốt nghiệp (6 TC)', group_id='pathway_project_seminar', required_course_codes=pc('pathway_project_seminar'),
                  choose_courses=dict(rule='choose_one_course', min_courses=1, credits_each=4, eligible_course_codes=sem, source_group_id='seminar_list', excludes_from_requirement='specialization_elective'), credits_required=10, conditions=[], source=S(cur, find(cur, 'Học 1 môn chuyên đề'), find(cur, 'Học 1 môn chuyên đề')), verification_status='source_supported'),
             ent('pathway_enterprise_project'), thesis('pathway_thesis')]
        comp = [dict(group_id='graduation_internship', course_codes=pc('graduation_internship'), credits=2, role='mandatory_companion')]
    elif short == 'KTPM':
        sem = [o['course_code'] for o in cur['occ'] if o['group_id'] == 'pathway_project_seminar' and o['course_code'] != 'SE507']
        P = [thesis('pathway_thesis', [ext('đủ điều kiện thực hiện Khóa luận tốt nghiệp theo quy chế của Trường', find(cur, 'Sinh viên đủ điều kiện thực hiện Khóa luận')), dict(type='group_size', max_students_per_topic=2, source=S(cur, find(cur, 'tối đa 02 sinh viên')))]),
             ent('pathway_enterprise_project', [ext('đủ điều kiện thực hiện Đồ án tốt nghiệp tại doanh nghiệp theo quy chế của Trường', find(cur, 'Sinh viên khi đủ điều kiện')), dict(type='group_size', max_students_per_topic=1, source=S(cur, find(cur, '1 sinh viên/ đề tài')))]),
             dict(pathway_id='project_and_seminar', label='Đồ án tốt nghiệp (6 TC) + tối thiểu 1 chuyên đề tốt nghiệp', group_id='pathway_project_seminar', required_course_codes=['SE507'],
                  choose_courses=dict(rule='minimum_course_count', min_courses=1, eligible_course_codes=sem, eligible_set_status='conflict_in_source', paragraph_says_stt_range=[2, 5], table_has_stt_range=[2, 6], uncertain_course_codes=['SE409']), credits_required=None, conditions=[],
                  source=S(cur, find(cur, 'Nhóm gồm Đồ án tốt nghiệp'), find(cur, 'SE409')), verification_status='needs_review')]
        comp = [dict(group_id='graduation_internship', course_codes=pc('graduation_internship'), credits=2, role='mandatory_companion_inferred'), dict(group_id='graduation_project_group', course_codes=pc('graduation_project_group'), credits=2, role='unresolved_status')]
    elif short in ('MMTTTDL', 'ATTT'):
        sem = [o['course_code'] for o in cur['occ'] if o['group_id'] == 'recommended_seminars']
        ligib = ext('Sinh viên đủ điều kiện làm khóa luận tốt nghiệp theo qui chế của trường', find(cur, 'Sinh viên đủ điều kiện làm khóa luận'))
        P = [thesis('pathway_thesis', [ligib]), ent('pathway_enterprise_project', [dict(type='applicability', text='Dành cho SV không đủ điều kiện làm KLTN hoặc đủ nhưng không muốn làm', computable=False)]),
             dict(pathway_id='project_and_seminar', label='Đồ án tốt nghiệp (6 TC) + chuyên đề tốt nghiệp', group_id='pathway_project_seminar', required_course_codes=['NT508'],
                  choose_courses=dict(rule='minimum_credits', min_credits=4, credits_basis='derived_10_minus_6_unverified', recommended_course_codes=sem, other_courses_allowed=(short == 'ATTT')), credits_required=10, conditions=[], source=S(cur, find(cur, 'Nhóm các môn học chuyên đề tốt nghiệp'), find(cur, 'Nhóm các môn học chuyên đề tốt nghiệp') + 1), verification_status='needs_review')]
        comp = [dict(group_id='graduation_internship_project', course_codes=pc('graduation_internship_project'), credits=4, role='mandatory_companion_inferred')]
    return P, comp

def finish(cur):
    P, comp = pathway_defs(cur)
    cur['pathways'] = P; cur['companions'] = comp
    inferred = cur['fmt'] == 'A'
    first = P[0]['source'] if P else None
    R(cur, 'graduation_pathway_choice', 'choose_one_pathway', pathway_ids=[p['pathway_id'] for p in P], mandatory_companions=comp, scope='graduation',
      description='Các đường tốt nghiệp là phương án thay thế; không cộng tín chỉ của tất cả đường.', source=first,
      verification_status='needs_review' if inferred or cur['short'] in ('KTPM', 'MMTTTDL', 'ATTT') else 'source_supported')
    for p in P:
        if p['pathway_id'] == 'project_and_seminar' and p.get('choose_courses'):
            R(cur, 'pathway_seminar_selection', p['choose_courses']['rule'] if p['choose_courses']['rule'] in ('choose_one_course', 'minimum_course_count', 'minimum_credits') else 'special_requirement', scope='pathway:project_and_seminar',
              detail=p['choose_courses'], source=p['source'], verification_status=p['verification_status'])
    if cur['short'] == 'ATTT':
        R(cur, 'specialization_choice', 'choose_one_pathway', scope='specialization', pathway_ids=['network_security', 'quantum_security'], group_ids=['spec_network_security', 'spec_quantum_security'], minimum_credits_each=9,
          source=S(cur, find(cur, 'Sinh viên chọn một trong hai chuyên ngành')), description='Sinh viên chọn một trong hai chuyên ngành; mỗi chuyên ngành tích lũy tối thiểu 9 TC.')
        R(cur, 'quantum_required_course', 'required_course', scope_group_id='spec_quantum_security', course_code='NT409', condition='chỉ khi chọn chuyên ngành An ninh lượng tử', source=S(cur, find(cur, 'NT409 - Điện toán lượng tử')))
    if cur['short'] == 'MMTTTDL':
        R(cur, 'specialization_choose_4', 'choose_n_courses', scope_group_id='specialization', n_courses=4, stated_credits=12, eligible_group_ids=['specialization'], eligible_course_codes=codes_in(cur, 'specialization'),
          source=S(cur, find(cur, 'Sinh viên chọn 4 môn')), verification_status='needs_review', notes=['NT549 có 4 TC nên 4 môn có thể là 13 TC; ràng buộc 12 TC và 4 môn được giữ song song.'])
    if cur['short'] == 'KTPM':
        R(cur, 'electives_do_not_split_by_direction', 'special_requirement', description='8 TC cơ sở ngành tự chọn và 16 TC chuyên ngành tự chọn áp dụng cho toàn danh sách; "Hướng Phát triển phần mềm/Game" chỉ là phân nhóm tổ chức, không có yêu cầu tối thiểu riêng.', scope_group_ids=['foundation_elective', 'specialization_elective'])
    if cur['short'] == 'TTDPT':
        R(cur, 'no_double_count_seminar', 'special_requirement', description='Môn đăng ký làm chuyên đề tốt nghiệp không được tính vào tín chỉ chuyên ngành tự chọn.', source=S(cur, find(cur, 'Môn được đăng ký làm môn chuyên đề')), scope_group_ids=['seminar_list', 'specialization_elective'])
        R(cur, 'directions_are_groupings', 'special_requirement', description='3 hướng ngành là phân nhóm; nguồn không bắt buộc chọn một hướng.', scope_group_ids=['direction_ai', 'direction_design', 'direction_marketing'], source=S(cur, find(cur, 'Sinh viên có thể đăng ký học các môn (tự chọn) chuyên ngành')))
        R(cur, 'program_total_declared', 'minimum_credits', scope='program', semantics='declared_program_total', minimum_credits=120, source=S(cur, find(cur, 'Tổng số tín chỉ\t\t120') or find(cur, 'Tổng số tín chỉ')), notes=['Khớp tổng các khối cấp cao nhất (43+27+32+6+12)'])
    # unresolved: Format A summary
    if cur['fmt'] == 'A' and 'graduation_summary' in cur['groups']:
        R(cur, 'graduation_summary_unresolved', 'unresolved_requirement', scope_group_id='graduation_summary', description='Bảng 3.5 không nêu loại môn/quy tắc chọn.', verification_status='unresolved', source=S(cur, G_line(cur)))
    # attach issues to requirements
    for r in cur['reqs']:
        gids = set([r.get('scope_group_id')] + (r.get('scope_group_ids') or []))
        for it in cur['issues']:
            if gids & set(it['affected_group_ids']) and it['resolution_status'] == 'needs_human_verification' and it['issue_id'] not in r['issue_ids']:
                r['issue_ids'].append(it['issue_id'])
                if it['severity'] in ('HIGH', 'CRITICAL') and r['verification_status'] == 'source_supported': r['verification_status'] = 'needs_review'
    return cur

def G_line(cur): return cur['groups']['graduation_summary']['source_line']

def global_issues(curs):
    g = []
    g.append(dict(issue_id='ISS-GLB-001', severity='MEDIUM', category='completeness', title='Không file nào có định danh khóa/phiên bản chương trình',
                  description='Cả 12 file không nêu khóa tuyển sinh hoặc phiên bản CTĐT của chính chương trình (KHDL/CNTT chỉ nhắc "khóa 2023/2025 trở về trước" cho quy đổi). cohort/version = null; curriculum_id là provisional theo tên file.',
                  affected_curricula=[c['curriculum_id'] for c in curs], suggested_action='Bổ sung khóa/phiên bản khi import.', resolution_status='needs_human_verification', blocks=['cohort_specific_logic']))
    g.append(dict(issue_id='ISS-GLB-002', severity='MEDIUM', category='special_courses', title='Quy tắc GPA/tín chỉ cho GDTC, GDQP chưa có trong nguồn',
                  description='ME001, PE231, PE232 ghi 0 TC hoặc "Tính riêng". Nguồn không nêu có tính vào khối hay GPA không. Giữ nguyên giá trị gốc; cần theo dõi hoàn thành riêng.',
                  affected_curricula=[c['curriculum_id'] for c in curs if any(m['course_code'] in ('ME001', 'PE231', 'PE232') for m in c['members'])], suggested_action='Xác nhận quy chế GPA.', resolution_status='needs_human_verification', blocks=['gpa_calculation_for_special_courses']))
    nf = [c['curriculum_id'] for c in curs if not c['file_stats']['was_nfc']]
    g.append(dict(issue_id='ISS-GLB-003', severity='LOW', category='formatting', title='Chuẩn hóa Unicode NFC và xuống dòng CRLF',
                  description='%d/12 file không ở dạng NFC (dấu tiếng Việt tách rời) và tất cả dùng CRLF. Đã chuẩn hóa NFC và LF; số dòng không đổi nên line_start/line_end vẫn khớp file gốc.' % len(nf), affected_curricula=nf, suggested_action='Không cần.', resolution_status='normalized_safe', blocks=['none']))
    g.append(dict(issue_id='ISS-GLB-004', severity='LOW', category='formatting', title='Tên file có dấu gạch dưới thay khoảng trắng',
                  description='Tên file trên đĩa dùng "_" (ví dụ Mạng_máy__tính_...), khác tên hiển thị trong tài liệu. Lưu cả source_file và source_file_display_name.', affected_curricula=[], resolution_status='normalized_safe', blocks=['none']))
    return g
