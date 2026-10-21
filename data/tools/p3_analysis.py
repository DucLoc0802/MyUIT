# -*- coding: utf-8 -*-
from p2_specs import *
from collections import defaultdict, OrderedDict


def children(cur, gid): return [g for g, v in cur['groups'].items() if v['parent_group_id'] == gid]
def descendants(cur, gid):
    out = []
    for c in children(cur, gid): out += [c] + descendants(cur, c)
    return out
def path_names(cur, gid):
    p = []; g = cur['groups'].get(gid)
    while g: p.append(g['name']); g = cur['groups'].get(g['parent_group_id'])
    return list(reversed(p))


def table_rows(cur, gid): return [o for o in cur['occ'] if o['group_id'] == gid and o['source_kind'] == 'table_row']

def comp_credits(cur, gid):
    """sum credits of compulsory rows (slots counted once) + lt/th"""
    tc = lt = th = 0; seen = set(); missing = 0
    for o in table_rows(cur, gid):
        if o['course_type'] == 'compulsory' or o['course_type'] == 'conditional':
            if o.get('slot_id'):
                if o['slot_id'] in seen: continue
                seen.add(o['slot_id'])
            if o['credits_total'] is None: missing += 1; continue
            tc += o['credits_total']; lt += o['credits_theory'] or 0; th += o['credits_practice'] or 0
    return tc, lt, th, missing


def expected(cur, gid, use_inferred=True):
    g = cur['groups'][gid]
    tc, lt, th, _ = comp_credits(cur, gid)
    kids = [k for k in children(cur, gid) if use_inferred or not cur['groups'][k]['parent_inferred']]
    alt = [k for k in kids if cur['groups'][k]['role'] == 'pathway']
    reg = [k for k in kids if k not in alt]
    tot = tc
    for k in reg:
        kg = cur['groups'][k]
        tot += kg['declared_credits'] if kg['declared_credits'] is not None else expected(cur, k, use_inferred)[0]
    altvals = set()
    for k in alt:
        kg = cur['groups'][k]; altvals.add(kg['declared_credits'] if kg['declared_credits'] is not None else expected(cur, k, use_inferred)[0])
    if alt: tot += max(altvals)
    return tot, sorted(altvals)


def pool_distinct(cur, gid):
    gids = [gid] + descendants(cur, gid); seen = {}
    for o in cur['occ']:
        if o['group_id'] in gids and o['source_kind'] == 'table_row' and o['credits_total'] is not None:
            seen[o['course_code']] = o['credits_total']
    return sum(seen.values()), len(seen)


def group_kind(cur, gid):
    gids = [gid] + descendants(cur, gid)
    rows = [o for o in cur['occ'] if o['group_id'] in gids and o['source_kind'] == 'table_row']
    g = cur['groups'][gid]
    if g['role'] in ('pathway', 'summary_listing', 'narrative_only', 'special_separate', 'transition', 'seminar_list'): return g['role']
    if not rows: return 'empty_or_container'
    if all(o['course_type'] in ('elective', 'free_elective', 'graduation_option') for o in rows): return 'pool'
    return 'block'


def analyze(cur):
    G = cur['groups']; occ = cur['occ']
    # section path on each occurrence + duplicates
    first_primary = {}
    for o in occ:
        o['source']['section'] = path_names(cur, o['group_id'])
        if o['source_kind'] == 'table_row': first_primary.setdefault(o['course_code'], o['occurrence_id'])
    for o in occ:
        if o['source_kind'] in ('summary_listing',) and o['course_code'] in first_primary:
            o['duplicate_of_occurrence'] = first_primary[o['course_code']]
    # memberships
    mem = OrderedDict()
    for o in occ: mem.setdefault(o['course_code'], []).append(o)
    members = []
    for code, os_ in mem.items():
        prim = [o for o in os_ if o['source_kind'] == 'table_row'] or os_
        base = next((o for o in prim if o['credit_status'] in ('ok', 'special_separate')), None) or next((o for o in prim if o['credit_status'] != 'missing'), prim[0])
        types = {o['course_type'] for o in os_ if o['course_type'] != 'unknown'}
        ctype = base['course_type'] if len(types) > 1 else (types.pop() if types else 'unknown')
        names = OrderedDict((o['course_name'], 0) for o in os_)
        flags = []
        if len({(o['credits_total'], o['credits_theory'], o['credits_practice']) for o in prim}) > 1: flags.append('credit_values_differ_between_occurrences')
        if len(names) > 1: flags.append('name_differs_between_occurrences')
        if len({o['course_type'] for o in os_ if o['course_type'] != 'unknown'}) > 1: flags.append('type_differs_between_occurrences')
        if len(os_) > 1: flags.append('multiple_occurrences')
        members.append(dict(
            membership_id='%s:%s' % (cur['curriculum_id'], code), curriculum_id=cur['curriculum_id'], course_code=code,
            course_name=base['course_name'], course_name_en=base.get('name_en'),
            credits_total=base['credits_total'], credits_theory=base['credits_theory'], credits_practice=base['credits_practice'],
            credit_status=base['credit_status'], credit_scope=base.get('credit_scope', 'course'),
            course_type=ctype, all_occurrence_course_types=sorted({o['course_type'] for o in os_}), classification_basis=base['classification_basis'],
            primary_group_id=base['group_id'], group_ids=list(OrderedDict.fromkeys(o['group_id'] for o in os_)),
            occurrences=[dict(occurrence_id=o['occurrence_id'], group_id=o['group_id'], source_kind=o['source_kind'],
                              course_type=o['course_type'], course_type_raw=o['course_type_raw'], classification_basis=o['classification_basis'],
                              credits_total=o['credits_total'], credits_theory=o['credits_theory'], credits_practice=o['credits_practice'],
                              credit_status=o['credit_status'], credit_raw=o['credit_raw'], credit_notes=o['credit_notes'],
                              slot_id=o.get('slot_id'), duplicate_of_occurrence=o.get('duplicate_of_occurrence'),
                              source=o['source']) for o in os_],
            flags=flags))
    cur['members'] = members
    # group stats & checks
    checks = []
    for gid, g in G.items():
        kind = group_kind(cur, gid); g['kind'] = kind
        tc, lt, th, miss = comp_credits(cur, gid)
        rows = table_rows(cur, gid)
        stats = dict(direct_rows=len(rows), compulsory_credits_direct=tc, compulsory_lt_direct=lt, compulsory_th_direct=th, rows_missing_credits=miss,
                     listed_credits_all_direct=sum(o['credits_total'] or 0 for o in rows if not o.get('slot_id')) + sum(s['credits'] or 0 for s in cur['slots'] if s['group_id'] == gid))
        d = g['declared_credits']
        chk = dict(group_id=gid, kind=kind, declared=d, declared_basis=g['declared_credits_basis'])
        if d is not None:
            if kind in ('block', 'empty_or_container'):
                e_all, alt = expected(cur, gid, True); e_dir, _ = expected(cur, gid, False)
                chk.update(expected_with_children=e_all, expected_without_inferred_children=e_dir, alt_values=alt)
                if e_all == d and e_dir == d: chk['status'] = 'match'
                elif e_all == d: chk['status'] = 'match_only_if_inferred_children_included'
                else: chk['status'] = 'mismatch'
                if kind == 'empty_or_container' and not children(cur, gid) and not rows: chk['status'] = 'no_courses_listed'
            elif kind == 'pool':
                pc, pn = pool_distinct(cur, gid)
                chk.update(pool_distinct_credits=pc, pool_distinct_courses=pn)
                chk['status'] = 'pool_sufficient' if pc >= d else 'pool_insufficient'
            elif kind == 'pathway':
                chk['listed_credits_all_direct'] = stats['listed_credits_all_direct']
                chk['status'] = 'pathway_listed_sum_equals_declared' if stats['listed_credits_all_direct'] == d else 'pathway_listed_sum_differs'
            elif kind == 'seminar_list':
                chk['status'] = 'table_total_declared'
            else: chk['status'] = 'not_checked'
            tr = g['declared_total_row']
            if tr:
                chk['total_row'] = tr
                chk['total_row_matches_declared'] = (tr['tc'] == d)
                if tr['lt'] is not None and kind == 'block':
                    # compare LT/TH to all descendant compulsory rows
                    ltc = thc = 0
                    for gg in [gid] + descendants(cur, gid):
                        a, b, c, _ = comp_credits(cur, gg); ltc += b; thc += c
                    chk['total_row_lt_th_computed'] = [ltc, thc]; chk['total_row_lt_th_declared'] = [tr['lt'], tr['th']]
        g['stats'] = stats; g['check'] = chk; checks.append(chk)
    cur['checks'] = checks
    # row-level checks
    rc = []
    for o in occ:
        if o['credit_status'] == 'ok' and o['source_kind'] == 'table_row' and o['credits_total'] != (o['credits_theory'] or 0) + (o['credits_practice'] or 0):
            rc.append(dict(occurrence_id=o['occurrence_id'], course_code=o['course_code'], tc=o['credits_total'], lt=o['credits_theory'], th=o['credits_practice'], line=o['source']['line_start'], raw=o['source']['raw_text'], kind='tc_ne_lt_plus_th'))
        if o['credit_status'] in ('missing', 'partial', 'invalid', 'placeholder_nonnumeric') and o['source_kind'] == 'table_row':
            rc.append(dict(occurrence_id=o['occurrence_id'], course_code=o['course_code'], line=o['source']['line_start'], raw=o['source']['raw_text'], kind='credit_' + o['credit_status']))
    cur['row_checks'] = rc
    # top-level derived sum
    tops = [g for g in G.values() if g['parent_group_id'] is None and g['role'] not in ('summary_listing', 'transition', 'narrative_only')]
    derived = None; note = None
    if tops and all(g['declared_credits'] is not None for g in tops):
        alt = [g for g in tops if g['role'] == 'pathway']
        s = sum(g['declared_credits'] for g in tops if g['role'] != 'pathway') + (max(g['declared_credits'] for g in alt) if alt else 0)
        derived = s; note = 'Tổng các khối cấp cao nhất đã khai báo (đường tốt nghiệp thay thế chỉ tính một lần). Chỉ là số suy diễn, KHÔNG phải tổng tín chỉ chính thức.'
    cur['derived_total'] = dict(value=derived, method=note)
    return cur


def analyze_all():
    curs = run_all()
    for c in curs: analyze(c)
    return curs

if __name__ == '__main__':
    import json
    for c in analyze_all():
        print('=====', c['short'], 'members', len(c['members']), 'derived', c['derived_total']['value'])
        for k in c['checks']:
            st = k.get('status')
            print('  ', k['group_id'], k['kind'], 'decl', k['declared'], st, {x: k[x] for x in ('expected_with_children', 'expected_without_inferred_children', 'pool_distinct_credits', 'listed_credits_all_direct') if x in k})
        for r in c['row_checks']: print('   ROW', r['kind'], r['course_code'], r.get('tc'), r.get('lt'), r.get('th'))
