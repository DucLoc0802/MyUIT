#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MyUIT curriculum parser (phase 1-3). Deterministic, source-traceable."""
import re, os, unicodedata
from collections import OrderedDict, Counter

SRC = '/mnt/user-data/uploads'
# disk_name, display_name_in_prompt, program_name, format, short_code
FILES = [
    ('Thương_mại_điện_tử.txt', 'Thương mại điện tử.txt', 'Thương mại điện tử', 'A', 'TMDT'),
    ('Hệ_thống_thông_tin.txt', 'Hệ thống thông tin.txt', 'Hệ thống thông tin', 'A', 'HTTT'),
    ('Kỹ_thuật_máy_tính.txt', 'Kỹ thuật máy tính.txt', 'Kỹ thuật máy tính', 'A', 'KTMT'),
    ('Khoa_học_dữ_liệu.txt', 'Khoa học dữ liệu.txt', 'Khoa học dữ liệu', 'B', 'KHDL'),
    ('Truyền_thông_đa_phương_tiện.txt', 'Truyền thông đa phương tiện.txt', 'Truyền thông đa phương tiện', 'D', 'TTDPT'),
    ('Mạng_máy__tính_và_truyền_thông_dữ_liệu.txt', 'Mạng máy  tính và truyền thông dữ liệu.txt', 'Mạng máy tính và truyền thông dữ liệu', 'B', 'MMTTTDL'),
    ('An_toàn_thông_tin.txt', 'An toàn thông tin.txt', 'An toàn thông tin', 'B', 'ATTT'),
    ('Kỹ_thuật_phần_mềm.txt', 'Kỹ thuật phần mềm.txt', 'Kỹ thuật phần mềm', 'B', 'KTPM'),
    ('Công_nghệ_thông_tin.txt', 'Công nghệ thông tin.txt', 'Công nghệ thông tin', 'B', 'CNTT'),
    ('Thiết_kế_vi_mạch.txt', 'Thiết kế vi mạch.txt', 'Thiết kế vi mạch', 'A', 'TKVM'),
    ('Trí_tuệ_nhân_tạo.txt', 'Trí tuệ nhân tạo.txt', 'Trí tuệ nhân tạo', 'A', 'TTNT'),
    ('Khoa_học_máy_tính.txt', 'Khoa học máy tính.txt', 'Khoa học máy tính', 'A', 'KHMT'),
]

CODE = r'[A-Z]{2,4}\d{2,4}'
OR = r'(?:hoặc|Hoặc)'


def nfc(s): return unicodedata.normalize('NFC', s)
def ws(s): return re.sub(r'\s+', ' ', s.replace('\u00a0', ' ')).strip()


def slugify(s):
    s = unicodedata.normalize('NFD', s.replace('đ', 'd').replace('Đ', 'D'))
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def pnum(s):
    """returns (value, status, note)"""
    s = ws(s)
    if s == '': return (None, 'blank', None)
    m = re.fullmatch(r'(\d+(?:\.\d+)?)', s)
    if m:
        v = float(m.group(1)); return (int(v) if v == int(v) else v, 'numeric', None)
    m = re.fullmatch(r'(\d+)\(\*\)', s)
    if m: return (int(m.group(1)), 'numeric', 'footnote_marker_(*)')
    m = re.fullmatch(r'(\d+)\(\d+\)\*', s)
    if m: return (int(m.group(1)), 'numeric', 'anomalous_notation_' + s)
    if s == 'Tính riêng': return (None, 'special_separate', None)
    if s == '*': return (None, 'placeholder', None)
    return (None, 'invalid', None)


TYPE_MAP = {'bắt buộc': 'compulsory', 'tự chọn': 'elective'}

# ---------------------------------------------------------------- containers

def new_cur(fi):
    disk, display, prog, fmt, short = fi
    raw = open(os.path.join(SRC, disk), 'rb').read().decode('utf-8')
    text = nfc(raw).replace('\r\n', '\n').replace('\r', '\n')
    lines = text.split('\n')
    cid = slugify(prog)
    cur = dict(
        short=short, curriculum_id=cid, source_file=disk, source_file_display_name=display, fmt=fmt,
        program_name=prog, lines=lines,
        file_stats=dict(bytes=len(raw.encode('utf-8')), total_lines=len(lines),
                        was_nfc=unicodedata.is_normalized('NFC', raw), had_crlf=('\r' in raw)),
        groups=OrderedDict(), occ=[], line_class={}, notes=[], equivalences=[], eq_rules=[],
        slots=[], extras={})
    return cur


def add_group(cur, gid, name, orig, parent, gtype, declared, basis, ln, role='group',
              tbasis=None, parent_inferred=False, declared_lt=None, declared_th=None, open_list=False):
    assert gid not in cur['groups'], (cur['short'], gid)
    cur['groups'][gid] = dict(
        group_id=gid, name=name, original_name=orig, parent_group_id=parent, parent_inferred=parent_inferred,
        role=role, default_course_type=gtype, default_type_basis=tbasis,
        declared_credits=declared, declared_credits_theory=declared_lt, declared_credits_practice=declared_th,
        declared_credits_basis=basis, evidence_lines=[ln], intro_text=[], source_line=ln,
        declared_total_row=None, open_list=open_list)
    return cur['groups'][gid]


def add_occ(cur, gid, code, name, tc, lt, th, type_raw, ln, ln_end, raw, kind='table_row', **extra):
    g = cur['groups'][gid]
    v_tc, s_tc, n_tc = pnum(tc) if isinstance(tc, str) else (tc, 'numeric' if tc is not None else 'blank', None)
    v_lt, s_lt, n_lt = pnum(lt) if isinstance(lt, str) else (lt, 'numeric' if lt is not None else 'blank', None)
    v_th, s_th, n_th = pnum(th) if isinstance(th, str) else (th, 'numeric' if th is not None else 'blank', None)
    sts = {s_tc, s_lt, s_th}
    if 'invalid' in sts: cs = 'invalid'
    elif 'special_separate' in sts: cs = 'special_separate'
    elif 'placeholder' in sts: cs = 'placeholder_nonnumeric'
    elif sts == {'numeric'}: cs = 'ok'
    elif s_tc == 'numeric': cs = 'partial_total_only'
    elif sts == {'blank'}: cs = 'missing'
    else: cs = 'partial'
    # type
    tr = ws(type_raw).lower() if type_raw else None
    ctype, tb = None, None
    if tr in TYPE_MAP:
        ctype = TYPE_MAP[tr]; tb = 'explicit_label'
        if ctype == 'elective' and g['default_course_type'] in ('free_elective', 'graduation_option'):
            ctype = g['default_course_type']; tb = 'explicit_label+group_role'
    else:
        ctype = g['default_course_type'] or 'unknown'; tb = g['default_type_basis'] or ('section_heading' if g['default_course_type'] else 'not_stated')
    o = dict(
        occurrence_id='%s:occ:%04d' % (cur['curriculum_id'], len(cur['occ']) + 1),
        course_code=code, course_name=ws(name) if name else None, name_raw=name, group_id=gid,
        credits_total=v_tc, credits_theory=v_lt, credits_practice=v_th,
        credit_status=cs, credit_raw=dict(tc=tc if isinstance(tc, str) else None, lt=lt if isinstance(lt, str) else None, th=th if isinstance(th, str) else None),
        credit_notes=[n for n in (n_tc, n_lt, n_th) if n],
        course_type_raw=type_raw, course_type=ctype, classification_basis=tb,
        source_kind=kind,
        source=dict(file=cur['source_file'], section=None, line_start=ln, line_end=ln_end, raw_text=raw))
    o.update(extra)
    cur['occ'].append(o)
    return o


def classify(cur, ln, c): cur['line_class'][ln] = c


# ---------------------------------------------------------------- Format A

A_LABELS = {
    'ĐC': ('general_education', 'Khối kiến thức giáo dục đại cương'),
    'CN': ('specialized', 'Khối kiến thức chuyên ngành'),
    'CSN': ('foundation', 'Khối kiến thức cơ sở ngành'),
    'TTTN': ('internship', 'Thực tập tốt nghiệp'),
    'Tự chọn tự do': ('free_elective', 'Tự chọn tự do'),
    'KLTN': ('graduation_thesis', 'Khóa luận tốt nghiệp'),
    'Đồ án tốt nghiệp tại doanh nghiệp': ('graduation_enterprise_project', 'Đồ án tốt nghiệp tại doanh nghiệp'),
}
A_ROW = re.compile(r'^(\d+)\t(\S+)\t(.+?)\t([\d.]+)\t([\d.]+)\t([\d.]+)\t(Bắt buộc|Tự chọn)$')
A_SUM = re.compile(r'^(%s)\t(.+?)\t([\d.]+)$' % CODE)


def parse_A(cur):
    L = cur['lines']; n = len(L); gid = None; in_summary = False
    for i, line in enumerate(L):
        ln = i + 1; s = line.rstrip()
        if not s.strip(): classify(cur, ln, 'blank'); continue
        if ln == 1 and s.startswith('3.3-3.4'): classify(cur, ln, 'title'); continue
        m = re.match(r'^(.+?) — yêu cầu ([\d.]+) TC$', s)
        if m:
            label, dec = m.group(1), int(float(m.group(2)))
            mm = re.match(r'^(Chuyên ngành|Cơ sở ngành) \(nhóm (\d+)\)$', label)
            if mm:
                if mm.group(1) == 'Chuyên ngành':
                    gid = 'specialized_elective_group_%s' % mm.group(2); par = 'specialized'
                else:
                    gid = 'foundation_elective_group_%s' % mm.group(2); par = 'foundation'
                if par not in cur['groups']: par = None
                add_group(cur, gid, label, label, par, 'elective', dec, 'heading_text', ln, role='elective_group',
                          tbasis='explicit_label', parent_inferred=bool(par))
            else:
                gid0, nm = A_LABELS[label]
                role = 'pathway' if gid0 in ('graduation_thesis', 'graduation_enterprise_project') else 'group'
                gtype = {'free_elective': 'free_elective', 'graduation_thesis': 'graduation_option',
                         'graduation_enterprise_project': 'graduation_option'}.get(gid0)
                add_group(cur, gid0, nm, label, None, gtype, dec, 'heading_text', ln, role=role,
                          tbasis='section_heading' if gtype else None)
                cur['groups'][gid0]['abbreviation_label'] = label if label in ('ĐC', 'CN', 'CSN', 'TTTN', 'KLTN') else None
                gid = gid0
            classify(cur, ln, 'group_heading'); continue
        if s.startswith('3.5.'):
            add_group(cur, 'graduation_summary', 'Khối kiến thức tốt nghiệp (bảng tổng hợp mục 3.5)', s, None, 'unknown', None,
                      None, ln, role='summary_listing', tbasis='not_stated')
            gid = 'graduation_summary'; in_summary = True
            classify(cur, ln, 'group_heading'); continue
        if re.match(r'^(STT|Mã MH)\t', s): classify(cur, ln, 'table_header'); continue
        nxt = L[i + 1].rstrip() if i + 1 < n else ''
        if nxt.startswith(s + ' — yêu cầu'): classify(cur, ln, 'section_label'); continue
        m = A_ROW.match(s)
        if m and not in_summary:
            o = add_occ(cur, gid, m.group(2), m.group(3), m.group(4), m.group(5), m.group(6), m.group(7), ln, ln, s,
                        stt=int(m.group(1)))
            classify(cur, ln, 'course_row'); continue
        m = A_SUM.match(s)
        if m and in_summary:
            add_occ(cur, gid, m.group(1), m.group(2), m.group(3), None, None, None, ln, ln, s, kind='summary_listing')
            classify(cur, ln, 'course_row'); continue
        classify(cur, ln, 'UNCLASSIFIED')
    for g in cur['groups'].values(): g['intro_text'] = []


# ---------------------------------------------------------------- generic (B/C)

def H(m, gid, name, parent=None, gtype=None, declared=None, mode='sw', sub=False, nth=1, role='group',
      tbasis=None, basis='heading_or_following_text', prefix=False, parent_inferred=False):
    return dict(m=m, gid=gid, name=name, parent=parent, gtype=gtype, declared=declared, mode=mode, sub=sub, nth=nth,
                role=role, tbasis=tbasis, basis=basis, prefix=prefix, parent_inferred=parent_inferred)

ROW_STD = re.compile(r'^(\d+)\.?\t(%s(?: %s %s)?)\t(.+?)\t([\d.]+)\t([\d.]+)\t([\d.]+)$' % (CODE, OR, CODE))
ROW_SPEC = re.compile(r'^(\d+)\.?\t(%s)\t(.+?)\tTính riêng$' % CODE)
ROW_NOCRED = re.compile(r'^(\d+)\.?\t(%s)\t([^\t]+)$' % CODE)
ROW_STAR = re.compile(r'^(\d+)\t\*\t(.+?)\t(\d+)\t\*\t\*$')
ROW_NOCODE = re.compile(r'^(\d+)\t\t(.+)$')
EQ_ROW = re.compile(r'^(\d+)\t(%s)\t(.+?)\t(%s)\t(.+)$' % (CODE, CODE))
EQ_CONT = re.compile(r'^(%s)\t(.+)$' % CODE)
AUTO_HDR = re.compile(r'^([^\t\d][^\t]*)\t(\d+)(?:\t(\d+)\t(\d+))?$')
TOTAL = re.compile(r'^Tổng số tín chỉ\t(\d+)\t(\d+)\t(\d+)$')
PE_HDR = re.compile(r'^([^\t\d][^\t]*)\tTính riêng$')
THEAD = re.compile(r'^(STT|TT|Mã môn học|Mã môn|Mã MH)\t')
CREDIT_TAIL = re.compile(r'^(.*?)\t?([\d.]+)\t([\d.]+)\t([\d.]+)$')


def emit_row(cur, gid, stt, code_field, name, tc, lt, th, type_raw, ln, ln_end, raw, **kw):
    """emit one occurrence or an alternative slot (X hoặc Y)."""
    if re.search(OR, code_field):
        codes = re.findall(CODE, code_field)
        names = [ws(x) for x in re.split(r'\s+%s\s+' % OR, name)]
        if len(names) != len(codes): names = [ws(name)] * len(codes)
        slot_id = '%s:slot:%s:%s' % (cur['curriculum_id'], gid, stt)
        cur['slots'].append(dict(slot_id=slot_id, group_id=gid, codes=codes, credits=pnum(tc)[0], raw=raw, ln=ln, ln_end=ln_end,
                                 combined_name=ws(re.sub(r'\bHoặc\b', 'hoặc', name))))
        for c, nm in zip(codes, names):
            add_occ(cur, gid, c, nm, tc, lt, th, type_raw, ln, ln_end, raw, stt=stt, slot_id=slot_id,
                    credit_scope='slot_shared', name_derived_from_paired_label=True,
                    course_type_override='conditional')
            cur['occ'][-1]['course_type'] = 'conditional'; cur['occ'][-1]['classification_basis'] = 'alternative_or_in_source'
    else:
        add_occ(cur, gid, code_field, name, tc, lt, th, type_raw, ln, ln_end, raw, stt=stt, **kw)


INI_RES = [re.compile(r'Thực tập [Qq]uốc tế \(mã môn (INI01), (\d)\s*TC\)'),
           re.compile(r'\((INI01) - (Thực tập [Qq]uốc tế) - (\d) tín chỉ\)')]


def parse_engine(cur, specs):
    L = cur['lines']; n = len(L); G = cur['groups']
    container = None; cur_gid = None; intro_open = False; counts = Counter()
    i = 0
    def cc(ln, c): cur['line_class'][ln] = c
    def mk_sub_auto(name, tc, lt, th, ln):
        nonlocal cur_gid
        base = slugify(name); gid = base
        if gid in G: gid = '%s.%s' % (container, base)
        k = 2
        while gid in G: gid = '%s.%s_%d' % (container, base, k); k += 1
        t = ws(name)
        gt = 'compulsory' if t.startswith('Bắt buộc') else ('elective' if t.startswith('Tự chọn') else (G[container]['default_course_type'] if container else None))
        tb = 'heading_text' if (t.startswith('Bắt buộc') or t.startswith('Tự chọn')) else (G[container]['default_type_basis'] if container else None)
        add_group(cur, gid, t, t, container, gt, int(tc), 'heading_row_credits', ln, tbasis=tb,
                  declared_lt=int(lt) if lt else None, declared_th=int(th) if th else None)
        cur_gid = gid
    while i < n:
        ln = i + 1; s = L[i].rstrip(); t = ws(s)
        if not t: cc(ln, 'blank'); i += 1; continue
        # 1. manual headings
        sp = None
        for idx, c in enumerate(specs):
            ok = (t == c['m']) if c['mode'] == 'eq' else t.startswith(c['m'])
            if ok:
                counts[idx] += 1
                if counts[idx] == c['nth']: sp = c
                break
        if sp:
            parent = sp['parent']
            if parent == '@c': parent = container
            gid = sp['gid']
            if sp['prefix']: gid = '%s.%s' % (parent, gid)
            add_group(cur, gid, sp['name'], t, parent, sp['gtype'], sp['declared'], sp['basis'] if sp['declared'] is not None else None,
                      ln, role=sp['role'], tbasis=sp['tbasis'], parent_inferred=sp['parent_inferred'])
            cur_gid = gid
            if not sp['sub']: container = gid
            intro_open = True; cc(ln, 'group_heading'); i += 1; continue
        # 2. transition rules (equivalences)
        if cur_gid == 'transition_rules':
            m = EQ_ROW.match(s)
            if m:
                e = dict(stt=int(m.group(1)), old=dict(course_code=m.group(2), course_name=ws(m.group(3))),
                         new=[dict(course_code=m.group(4), course_name=ws(m.group(5)))], line_start=ln, line_end=ln, raw_text=s)
                # "Và" continuation
                if i + 2 < n and ws(L[i + 1]) == 'Và' and EQ_CONT.match(L[i + 2].rstrip()):
                    mc = EQ_CONT.match(L[i + 2].rstrip())
                    e['new'].append(dict(course_code=mc.group(1), course_name=ws(mc.group(2)))); e['line_end'] = ln + 2
                    e['raw_text'] = '\n'.join(L[i:i + 3]).replace('\r', '')
                    cc(ln + 1, 'equivalence_row'); cc(ln + 2, 'equivalence_row'); i += 2
                cur['equivalences'].append(e); cc(ln, 'equivalence_row'); i += 1; continue
            if re.fullmatch(r'\d+', t): cc(ln, 'table_row_marker'); i += 1; continue
        # 3. totals
        m = TOTAL.match(s)
        if m:
            G[container]['declared_total_row'] = dict(tc=int(m.group(1)), lt=int(m.group(2)), th=int(m.group(3)), line=ln)
            G[container]['evidence_lines'].append(ln); cc(ln, 'table_total'); intro_open = False; i += 1; continue
        # 4. table headers / legends
        if THEAD.match(s) or t == 'STT': cc(ln, 'table_header'); intro_open = False; i += 1; continue
        if t == 'Chú thích:' or re.match(r'^(TC|LT|TH): ', t) or t.startswith('Ghi chú: TC:'): cc(ln, 'legend'); i += 1; continue
        # 5. PE header
        m = PE_HDR.match(s)
        if m and not re.match(r'^\d', s):
            nm = ws(m.group(1)); gid = slugify(nm)
            if gid in G: gid = '%s.%s' % (container, gid)
            add_group(cur, gid, nm, nm, container, 'special_separate', None, None, ln, role='special_separate', tbasis='explicit_label_tinh_rieng')
            cur_gid = gid; intro_open = False; cc(ln, 'group_heading'); i += 1; continue
        # 6. auto header with credits
        m = AUTO_HDR.match(s)
        if m:
            mk_sub_auto(m.group(1), m.group(2), m.group(3), m.group(4), ln); intro_open = False; cc(ln, 'group_heading'); i += 1; continue
        # 7. rows
        m = ROW_STD.match(s)
        if m:
            emit_row(cur, cur_gid, int(m.group(1)), m.group(2), m.group(3), m.group(4), m.group(5), m.group(6), None, ln, ln, s)
            intro_open = False; cc(ln, 'course_row'); i += 1; continue
        m = ROW_SPEC.match(s)
        if m:
            add_occ(cur, cur_gid, m.group(2), m.group(3), 'Tính riêng', 'Tính riêng', 'Tính riêng', None, ln, ln, s, stt=int(m.group(1)))
            intro_open = False; cc(ln, 'course_row'); i += 1; continue
        m = ROW_STAR.match(s)
        if m:
            gid = 'free_elective'
            add_group(cur, gid, ws(m.group(2)), s, None, 'free_elective', int(m.group(3)), 'placeholder_row_credits', ln, role='free_elective_placeholder', tbasis='explicit_label')
            cur['extras']['free_elective_placeholder_row'] = dict(line=ln, raw=s)
            cur_gid = gid; container = gid; intro_open = True; cc(ln, 'placeholder_row'); i += 1; continue
        m = ROW_NOCODE.match(s)
        if m:
            cur['extras'].setdefault('code_less_rows', []).append(dict(group_id=cur_gid, line=ln, text=ws(m.group(2)), raw=s))
            cc(ln, 'placeholder_row'); i += 1; continue
        m = ROW_NOCRED.match(s)
        if m:
            add_occ(cur, cur_gid, m.group(2), m.group(3), None, None, None, None, ln, ln, s, stt=int(m.group(1)))
            intro_open = False; cc(ln, 'course_row'); i += 1; continue
        # multi-line PET/IEL rows: "13" then code/name parts until credits
        if re.fullmatch(r'\d+', t):
            j = i + 1; parts = []; end = None
            while j < n and j < i + 12:
                tj = L[j].rstrip()
                mt = CREDIT_TAIL.match(tj) if tj.strip() else None
                if mt and (re.search(r'\t', tj) or re.fullmatch(r'[\d.]+', tj.strip()) is None):
                    pre = mt.group(1).strip()
                    if pre: parts.append(pre)
                    end = (j, mt); break
                if tj.strip(): parts.append(ws(tj))
                j += 1
            if end and any(re.search(CODE, p) for p in parts):
                codes = [p for p in parts if re.search(CODE, p)]; names = [p for p in parts if not re.search(CODE, p)]
                code_field = ' '.join(codes); nm = ' '.join(names)
                raw = '\n'.join(L[i:end[0] + 1]).replace('\r', '')
                emit_row(cur, cur_gid, int(t), code_field, nm, end[1].group(2), end[1].group(3), end[1].group(4), None, ln, end[0] + 1, raw)
                for k in range(ln, end[0] + 2): cc(k, 'course_row' if L[k - 1].strip() else 'blank')
                intro_open = False; i = end[0] + 1; continue
        # 8. narrative
        cc(ln, 'narrative'); cur['notes'].append(dict(group_id=cur_gid, line=ln, text=t))
        if intro_open and cur_gid: G[cur_gid]['intro_text'].append(t); G[cur_gid]['evidence_lines'].append(ln)
        for r in INI_RES:
            mi = r.search(t)
            if mi:
                if len(mi.groups()) == 2: code, name, tc = mi.group(1), 'Thực tập quốc tế', mi.group(2)
                else: code, name, tc = mi.group(1), mi.group(2), mi.group(3)
                if cur_gid != 'free_elective' and 'free_elective' not in G: pass
                tgt = 'free_elective' if 'free_elective' in G else cur_gid
                add_occ(cur, tgt, code, name, int(tc), None, None, None, ln, ln, t, kind='narrative_mention')
        if 'đề nghị của Khoa' in t and cur_gid and cur_gid in G:
            G[cur_gid]['open_list'] = True
            if container and container in G: G[container]['open_list'] = True
        # english equivalence rules
        mq = re.match(r'^((?:PET0\d|IEL0\d)(?:, (?:PET0\d|IEL0\d))*) tương đương (.+)\.$', t)
        if mq:
            cur['eq_rules'].append(dict(kind='equivalence', from_codes=mq.group(1).split(', '), equivalent_to=[x.strip() for x in mq.group(2).split(', ')], line=ln, raw_text=t))
        mq = re.match(r'^Nếu SV chưa qua (.+) thì học ((?:PET0\d|IEL0\d)(?:, (?:PET0\d|IEL0\d))*) thay thế\.$', t)
        if mq:
            cur['eq_rules'].append(dict(kind='conditional_substitution', if_not_passed=[x.strip() for x in mq.group(1).split(', ')], take_codes=mq.group(2).split(', '), line=ln, raw_text=t))
        i += 1


# ---------------------------------------------------------------- Format D (bilingual, multi-line)
D_START = re.compile(r'^(\d+)\t(MM\*{3}|%s)(?:\t(.*))?$' % CODE)
D_PET = re.compile(r'^(\d+)\t((?:PET0\d) hoặc (?:IEL0\d))\t(.+?)\t(\d+)\t(\d+)\t(.*?)\t(\d+)$')
D_END = re.compile(r'^(?:(.*?)\t)?(bắt buộc|tự chọn)\t(\d+)\t(\d+)\t(.*)$', re.I)
D_END_SP = re.compile(r'^(?:(.*?)\t)?(bắt buộc|tự chọn)\tTính riêng$', re.I)


def parse_D(cur):
    L = cur['lines']; n = len(L); G = cur['groups']
    SP = [
        ('5.3 ', dict(gid='general', name='Khối kiến thức giáo dục đại cương', parent=None, gtype='compulsory', declared=43, tbasis='inferred_from_structure', container=True)),
        ('I\tKiến thức giáo dục đại cương', dict(existing='general')),
        ('Chính trị pháp luật (13 TC)', dict(gid='political_law', name='Chính trị pháp luật', parent='general', gtype='compulsory', declared=13, tbasis='inferred_from_structure')),
        ('Giáo dục thể chất – Giáo dục quốc phòng', dict(gid='pe_defense', name='Giáo dục thể chất – Giáo dục quốc phòng', parent='general', gtype='special_separate', declared=None, role='special_separate', tbasis='explicit_label_tinh_rieng')),
        ('Ngoại ngữ (12 TC)', dict(gid='foreign_language', name='Ngoại ngữ', parent='general', gtype='compulsory', declared=12, tbasis='inferred_from_structure')),
        ('Toán – Tin học – Khoa học tự nhiên (10 TC)', dict(gid='math_it_science', name='Toán – Tin học – Khoa học tự nhiên', parent='general', gtype='compulsory', declared=10, tbasis='inferred_from_structure')),
        ('Khoa học xã hội – Nghệ thuật - Kinh tế - Quản lý (8 TC)', dict(gid='social_arts_econ_mgmt', name='Khoa học xã hội – Nghệ thuật – Kinh tế – Quản lý', parent='general', gtype='compulsory', declared=8, tbasis='inferred_from_structure')),
        ('5.4 ', dict(gid='foundation', name='Khối kiến thức cơ sở ngành', parent=None, gtype=None, declared=27, container=True)),
        ('II\tKiến thức cơ sở ngành', dict(existing='foundation')),
        ('Bắt buộc cơ sở ngành', dict(gid='foundation_required', name='Bắt buộc cơ sở ngành', parent='foundation', gtype='compulsory', declared=23, tbasis='heading_text')),
        ('Tự chọn cơ sở ngành', dict(gid='foundation_elective', name='Tự chọn cơ sở ngành', parent='foundation', gtype='elective', declared=4, tbasis='heading_text')),
        ('5.5 ', dict(gid='specialization_elective', name='Khối kiến thức chuyên ngành', parent=None, gtype='elective', declared=32, tbasis='section_text_tu_chon', container=True)),
        ('III\tKiến thức chuyên ngành', dict(existing='specialization_elective')),
        ('Hướng ngành AI ứng dụng', dict(gid='direction_ai', name='Hướng ngành AI ứng dụng trong Truyền thông Đa phương tiện', parent='specialization_elective', gtype='elective', declared=None, role='direction', tbasis='section_text_tu_chon')),
        ('Hướng ngành Thiết kế đa phương tiện', dict(gid='direction_design', name='Hướng ngành Thiết kế đa phương tiện', parent='specialization_elective', gtype='elective', declared=None, role='direction', tbasis='section_text_tu_chon')),
        ('Hướng ngành Công nghệ marketing', dict(gid='direction_marketing', name='Hướng ngành Công nghệ marketing', parent='specialization_elective', gtype='elective', declared=None, role='direction', tbasis='section_text_tu_chon')),
        ('5.6 ', dict(gid='free_elective', name='Khối kiến thức khác và tự chọn tự do', parent=None, gtype='free_elective', declared=6, tbasis='section_text_tu_chon', container=True)),
        ('IV\tCác môn học tự chọn tự do được gợi ý', dict(gid='free_elective_suggested', name='Các môn học tự chọn tự do được gợi ý', parent='free_elective', gtype='free_elective', declared=None, tbasis='section_text_tu_chon')),
        ('5.7 ', dict(gid='graduation', name='Khối kiến thức tốt nghiệp', parent=None, gtype=None, declared=12, container=True)),
        ('V\tKhối kiến thức tốt nghiệp', dict(existing='graduation')),
        ('Bảng 16:', dict(gid='seminar_list', name='Danh sách các môn học Chuyên đề tốt nghiệp', parent='graduation', gtype='graduation_option', declared=4, role='seminar_list', tbasis='explicit_label', basis='table_total_row')),
    ]
    cur_gid = None; container = None; intro_open = False; in_thead = False; i = 0
    def cc(ln, c): cur['line_class'][ln] = c
    created = set()
    while i < n:
        ln = i + 1; s = L[i].rstrip(); t = ws(s)
        if not t: cc(ln, 'blank'); i += 1; continue
        if re.match(r'^Bảng 1[1-5]:', t):
            cc(ln, 'table_title'); in_thead = True; i += 1
            continue
        hit = None
        for pre, spc in SP:
            if s.startswith(pre) or t.startswith(ws(pre)): hit = (pre, spc); break
        if hit:
            pre, spc = hit; in_thead = False
            if 'existing' in spc:
                cur_gid = spc['existing']; container = cur_gid; cc(ln, 'group_heading'); i += 1; continue
            gid = spc['gid']
            if gid in created: raise Exception(gid)
            created.add(gid)
            add_group(cur, gid, spc['name'], t, spc['parent'], spc['gtype'], spc['declared'], spc.get('basis', 'heading_or_following_text') if spc['declared'] is not None else None,
                      ln, role=spc.get('role', 'group'), tbasis=spc.get('tbasis'))
            cur_gid = gid
            if spc.get('container'): container = gid
            intro_open = True; cc(ln, 'group_heading'); i += 1; continue
        if in_thead and not D_START.match(s) and not D_PET.match(s):
            cc(ln, 'table_header'); i += 1; continue
        m = re.match(r'^Tổng số tín chỉ\t+(\d+)\t*$', s)
        if m:
            tg = 'seminar_list' if cur_gid == 'seminar_list' else container
            G[tg]['declared_total_row'] = dict(tc=int(m.group(1)), lt=None, th=None, line=ln); G[tg]['evidence_lines'].append(ln)
            cc(ln, 'table_total'); i += 1; continue
        m = D_PET.match(s)
        if m:
            emit_row(cur, cur_gid, int(m.group(1)), m.group(2), m.group(3), m.group(4), m.group(5), m.group(7), None, ln, ln, s,)
            cur['occ'][-1]['source']['anomaly'] = 'lab_column_contains_course_code_text'
            cc(ln, 'course_row'); i += 1; continue
        m = D_START.match(s)
        if m:
            j = i; parts = []; end = None
            rest = m.group(3)
            if rest and rest.strip(): parts.append(ws(rest))
            # the start line itself may already contain the terminator (not expected)
            k = i + 1
            while k < n and k < i + 14:
                tk = L[k].rstrip()
                me = (D_END.match(tk) or D_END_SP.match(tk)) if tk.strip() else None
                if me:
                    if me.group(1) and me.group(1).strip(): parts.append(ws(me.group(1)))
                    end = (k, me); break
                if D_START.match(tk): break
                if tk.strip(): parts.append(ws(tk))
                k += 1
            if not end: raise Exception('unterminated D row at %d' % ln)
            me = end[1]
            name_vi = parts[0] if parts else None; name_en = parts[1] if len(parts) > 1 else None
            raw = '\n'.join(L[i:end[0] + 1]).replace('\r', '')
            code = m.group(2)
            if code == 'MM***':
                cur['extras'].setdefault('code_less_rows', []).append(dict(group_id=cur_gid, line=ln, text=name_vi, name_en=name_en, raw=raw, placeholder_code='MM***', credits_total=int(me.group(3)), credits_theory=int(me.group(4)), credits_practice_raw=ws(me.group(5))))
            else:
                if me.re is D_END_SP: c3 = c4 = c5 = 'Tính riêng'
                else: c3, c4, c5 = me.group(3), me.group(4), (me.group(5).strip() or None)
                add_occ(cur, cur_gid, code, name_vi, c3, c4, c5, me.group(2), ln, end[0] + 1, raw, stt=int(m.group(1)), name_en=name_en)
            for q in range(ln, end[0] + 2): cc(q, 'course_row' if L[q - 1].strip() else 'blank')
            intro_open = False; i = end[0] + 1; continue
        # narrative
        cc(ln, 'narrative'); cur['notes'].append(dict(group_id=cur_gid, line=ln, text=t))
        if intro_open and cur_gid: G[cur_gid]['intro_text'].append(t); G[cur_gid]['evidence_lines'].append(ln)
        if 'đề nghị của Khoa' in t and cur_gid: G[cur_gid]['open_list'] = True
        i += 1
    # re-home graduation rows into pathways (by course code; flat table in source)
    add_group(cur, 'graduation_internship', 'Thực tập', 'Thực tập (bảng 15)', 'graduation', 'compulsory', 2, 'table_row_credits', 0, tbasis='explicit_label')
    add_group(cur, 'pathway_project_seminar', 'Hình thức: Chuyên đề (4 TC) + Đồ án tốt nghiệp (6 TC)', 'Học 1 môn chuyên đề (4 tín chỉ) và đăng ký thực hiện Đồ án tốt nghiệp (6 tín chỉ)', 'graduation', 'graduation_option', 10, 'derived_sum_4_plus_6', 0, role='pathway', tbasis='explicit_label')
    add_group(cur, 'pathway_enterprise_project', 'Hình thức: Đồ án tốt nghiệp tại doanh nghiệp', 'Đăng ký thực hiện Đồ án tốt nghiệp tại doanh nghiệp (10 tín chỉ)', 'graduation', 'graduation_option', 10, 'section_text', 0, role='pathway', tbasis='explicit_label')
    add_group(cur, 'pathway_thesis', 'Hình thức: Khóa luận tốt nghiệp', 'Đăng ký thực hiện Khóa luận tốt nghiệp (10 tín chỉ)', 'graduation', 'graduation_option', 10, 'section_text', 0, role='pathway', tbasis='explicit_label')
    for g in ('graduation_internship', 'pathway_project_seminar', 'pathway_enterprise_project', 'pathway_thesis'):
        G[g]['source_line'] = G['graduation']['source_line']
    G['seminar_list']['parent_group_id'] = 'pathway_project_seminar'
    remap = {'MM302': 'graduation_internship', 'MM504': 'pathway_project_seminar', 'MM506': 'pathway_enterprise_project', 'MM505': 'pathway_thesis'}
    for o in cur['occ']:
        if o['group_id'] == 'graduation' and o['course_code'] in remap:
            o['group_id'] = remap[o['course_code']]; o['regrouped_from'] = 'graduation (flat Bảng 15)'
    for r in cur['extras'].get('code_less_rows', []):
        if r.get('placeholder_code') == 'MM***': r['group_id'] = 'pathway_project_seminar'


def parse_all(fi):
    cur = new_cur(fi)
    return cur
