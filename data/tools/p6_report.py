# -*- coding: utf-8 -*-
import sys
from p5_write import *

def md_table(head, rows):
    out = ['| ' + ' | '.join(head) + ' |', '|' + '|'.join(['---'] * len(head)) + '|']
    for r in rows: out.append('| ' + ' | '.join(str(x).replace('|', '\\|').replace('\n', ' ') for x in r) + ' |')
    return '\n'.join(out)

def main2():
    curs, courses, cx, gl, issues, unres = main()
    import subprocess
    print(subprocess.run([sys.executable, '/home/claude/build/validate.py'], capture_output=True, text=True).stdout)
    val = json.load(open(OUT + '/validation/validation-summary.json', encoding='utf-8'))
    st = {c['short']: c['stats'] for c in curs}
    tot_mem = sum(len(c['members']) for c in curs); tot_occ = sum(len(c['occ']) for c in curs)
    sev = Counter(i['severity'] for i in issues); gsev = Counter(i['severity'] for i in gl)
    allsev = sev + gsev
    L = []
    A = L.append
    A('# Báo cáo chất lượng dữ liệu — 12 chương trình đào tạo MyUIT\n')
    A('*Sinh tự động từ dữ liệu đã trích xuất. Mọi con số dưới đây đều có thể truy vết trong `curricula/*.json`, `review/source-traceability.json` và `validation/*.json`.*\n')
    A('## 1. Tổng quan 12 chương trình đào tạo\n')
    A(md_table(['Chỉ số', 'Giá trị'], [
        ['Số file nguồn đã xử lý', '12 / 12'], ['Số chương trình (provisional, theo tên file)', 12],
        ['Số mã môn duy nhất (catalog toàn cục)', len(courses)], ['Tổng số course membership (mã môn × chương trình)', tot_mem],
        ['Tổng số occurrence (số lần xuất hiện, gồm lặp)', tot_occ],
        ['Số issue theo chương trình', len(issues)], ['Số issue toàn cục', len(gl)],
        ['Phân bố mức độ (CRITICAL/HIGH/MEDIUM/LOW)', '%d / %d / %d / %d' % (allsev['CRITICAL'], allsev['HIGH'], allsev['MEDIUM'], allsev['LOW'])],
        ['Kiểm định tự động (validate.py)', '%d/%d đạt' % (val['passed'], val['total_checks'])]]))
    A('\n**Đánh giá chung:** dữ liệu môn học (mã, tên, TC/LT/TH) được trích xuất đầy đủ và đối soát 100%% theo dòng với nguồn. Không có issue CRITICAL. Có %d issue HIGH cần người xác minh (HTTT khối CN, TTDPT 32 vs 28 TC, KTPM danh sách chuyên đề). Các quy tắc tốt nghiệp ở 6 file dạng bảng ĐC/CN/CSN chỉ được suy ra một phần (xem mục 6).\n' % allsev['HIGH'])
    A('Không có file nào nêu khóa/phiên bản chương trình; `cohort` và `version` đều là `null`, `curriculum_id` là định danh provisional theo tên file.\n')
    A('## 2. Kết quả làm sạch\n')
    nf = [c['short'] for c in curs if not c['file_stats']['was_nfc']]
    A(md_table(['Hạng mục', 'Kết quả'], [
        ['Unicode', 'Chuẩn hóa NFC; %d/12 file gốc không ở dạng NFC (%s). Ngoài ra KHDL dùng “‒” (U+2012) thay “–” ở SS007/SS008: giữ nguyên tên theo chương trình.' % (len(nf), ', '.join(nf))],
        ['Xuống dòng', 'Tất cả file CRLF → LF. Số dòng không đổi nên `line_start/line_end` khớp file gốc.'],
        ['Mã môn', 'Không sửa mã nào; kiểm tra `code_in_raw_text` và round-trip mã nguồn ↔ output đều đạt.'],
        ['Số', '`4.0` → 4, `3.0` → 3, `0` giữ 0 (nguồn ghi 0), `Tính riêng` → `credit_status = special_separate` (không có số), `*` → placeholder không phải 0, trống → null. Ký hiệu `1(*)`, `1(1)*` → 1 kèm credit_notes và credit_raw.'],
        ['Tên môn', 'Gộp khoảng trắng/xuống dòng; không đổi chữ hoa/thường hay dấu. Tên tiếng Anh (TTDPT) lưu riêng ở `course_name_en`, giữ nguyên lỗi chính tả.'],
        ['Trùng lặp', 'Mỗi mã một membership/chương trình; các lần xuất hiện nằm trong `occurrences`. Bảng 3.5 của 6 file dạng bảng là `summary_listing`, không cộng tín chỉ lần hai.'],
        ['Môn "A hoặc B"', 'PET01/IEL01, PET02/IEL02 → `alternative_slots` + `choose_one_course`, tín chỉ khe tính một lần.'],
        ['Bảng quy đổi (KHDL, CNTT mục 6.6)', 'Lưu ở `equivalence_rules`, không tạo membership cho mã cũ.']]))
    A('\n## 3. Thống kê theo chương trình\n')
    rows = []
    for c in curs:
        s = c['stats']; t = s['membership_by_type']
        rows.append([c['program_name'], s['unique_course_codes'], s['course_rows_table'], t.get('compulsory', 0), t.get('conditional', 0), t.get('elective', 0), t.get('free_elective', 0), t.get('graduation_option', 0), t.get('unknown', 0) + t.get('special_separate', 0), s['knowledge_groups'], s['listed_compulsory_credits_distinct_courses'], s['derived_sum_of_declared_top_level_blocks'] if s['derived_sum_of_declared_top_level_blocks'] else 'chưa xác định'])
    A(md_table(['Chương trình', 'Mã duy nhất', 'Dòng bảng', 'Bắt buộc', 'Lựa chọn khe (PET/IEL)', 'Tự chọn', 'Tự chọn tự do', 'Tùy chọn TN', 'Khác/unknown', 'Nhóm', 'Σ TC bắt buộc liệt kê', 'Σ khối khai báo (suy diễn)'], rows))
    A('\n*Σ TC bắt buộc liệt kê* chỉ là tổng các môn bắt buộc đã liệt kê (không gồm tín chỉ khe PET/IEL), không phải tổng chương trình. *Σ khối khai báo* là tổng suy diễn của các khối cấp cao nhất đã khai báo; **không** phải tổng chính thức. Chỉ TTDPT khai báo trực tiếp 120 TC (khớp với tổng các khối). Với các chương trình còn lại: *Chưa thể xác định tổng tín chỉ đáng tin cậy từ dữ liệu hiện có.*\n')
    A('Yêu cầu khai báo từng khối được liệt kê đầy đủ trong `validation/curriculum-statistics.json` (`declared_group_requirements`).\n')
    A('## 4. Các vấn đề dữ liệu\n')
    A('Toàn bộ issue (đầy đủ trích dẫn nguồn) nằm trong `review/all-issues.json`; chưa giải quyết nằm trong `review/unresolved-issues.json`.\n')
    A('### 4.1 Issue toàn cục\n')
    A(md_table(['ID', 'Mức', 'Tiêu đề', 'Trạng thái', 'Mô tả'], [[g['issue_id'], g['severity'], g['title'], g['resolution_status'], g['description']] for g in gl]))
    A('\n### 4.2 Issue HIGH và MEDIUM (chi tiết)\n')
    for i in sorted(issues, key=lambda x: (SEV_ORDER[x['severity']], x['issue_id'])):
        if i['severity'] not in ('HIGH', 'MEDIUM', 'CRITICAL'): continue
        ex = '; '.join('dòng %s: “%s”' % (e.get('line'), (e.get('text') or '')[:110]) for e in i['source_excerpts'][:2] if 'line' in e and e.get('line'))
        A('- **%s [%s]** (%s) — %s. %s %s  \n  *Môn:* %s · *Nhóm:* %s · *Trạng thái:* %s · *Chặn:* %s  \n  *Hành động:* %s' % (i['issue_id'], i['severity'], i['source_file'], i['title'], i['description'], ('Nguồn: ' + ex) if ex else '', ', '.join(i['affected_course_codes'][:12]) or '—', ', '.join(i['affected_group_ids']) or '—', i['resolution_status'], ', '.join(i['blocks']), i['suggested_action'] or '—'))
        if i['possible_causes_unverified']: A('  *Nguyên nhân có thể (chưa chứng minh):* ' + '; '.join(i['possible_causes_unverified']))
    A('\n### 4.3 Issue LOW\n')
    A(md_table(['ID', 'File', 'Tiêu đề', 'Trạng thái'], [[i['issue_id'], i['source_file'], i['title'], i['resolution_status']] for i in sorted(issues, key=lambda x: x['issue_id']) if i['severity'] == 'LOW']))
    A('\n## 5. Mâu thuẫn tín chỉ (khai báo so với tính toán)\n')
    rows = []
    for c in curs:
        for g in c['groups'].values():
            k = g['check']
            if g['declared_credits'] is None: continue
            if k.get('status') in ('mismatch', 'match_only_if_inferred_children_included', 'no_courses_listed', 'pool_insufficient', 'pathway_listed_sum_differs'):
                calc = k.get('expected_with_children', k.get('pool_distinct_credits', k.get('listed_credits_all_direct')))
                rows.append([c['short'], g['name'], g['declared_credits'], calc, k.get('expected_without_inferred_children', ''), k['status']])
    A(md_table(['CT', 'Khối', 'Khai báo', 'Tính được', 'Chỉ môn bắt buộc trực tiếp', 'Kết luận'], rows))
    ok_blocks = sum(1 for c in curs for g in c['groups'].values() if g['check'].get('status') == 'match')
    A('\nCòn lại, %d khối có tổng khai báo khớp hoàn toàn với tổng tín chỉ môn bắt buộc liệt kê. Giá trị khai báo luôn được giữ nguyên; giá trị tính toán nằm riêng.' % ok_blocks)
    A('\n- **HTTT / CN:** khai báo 15 TC, liệt kê 22 môn Bắt buộc = 75 TC. Giữ 15; không thay bằng 75. Khối này *không* được dùng làm quy tắc hoàn thành đã xác minh.')
    A('- **KTMT, TKVM / CN:** khai báo 12 TC, môn bắt buộc 4 TC; chênh 8 TC đúng bằng "Chuyên ngành (nhóm 1)" yêu cầu 8 TC → khớp chỉ khi nhóm đó thuộc CN (giả thuyết, chưa xác minh).')
    A('- **TTNT, KHMT / CSN:** TTNT 57 = 45 + 3×4; KHMT 45 = 33 + 3×4 (ba nhóm "Cơ sở ngành (nhóm 1–3)") → cùng giả thuyết.')
    A('- **TTDPT:** 32 TC (mục 5.5) so với 28 TC (mục 5.7); với 32 tổng các khối = 120 (khớp khai báo), với 28 chỉ 116.\n')
    A('## 6. Quy tắc học vụ đặc biệt\n')
    A('### 6.1 Môn lựa chọn tương đương\n')
    A('Mọi chương trình dùng PET/IEL (KHDL, TTDPT, MMTTTDL, ATTT, KTPM, CNTT) có hai `choose_one_course` (6 TC mỗi khe). Sáu chương trình còn lại liệt kê Anh văn 1–3 (ENG01–ENG03, 4 TC mỗi môn) như môn bắt buộc thường. Hai tập này **không** được gộp thành một.\n')
    A('### 6.2 Yêu cầu tự chọn và tự chọn tự do\n')
    rows = []
    for c in curs:
        for r in c['reqs']:
            if r['requirement_type'] == 'minimum_credits' and r.get('semantics') in ('elective_minimum', 'free_elective_minimum'):
                rows.append([c['short'], r['scope_group_id'], r['semantics'], r['minimum_credits'], len(r.get('eligible_course_codes') or []), r['eligible_set_status'], r['verification_status']])
    A(md_table(['CT', 'Nhóm', 'Loại', 'Tối thiểu TC', 'Số môn đủ điều kiện liệt kê', 'Tập môn', 'Xác minh'], rows))
    A('\nCác "Hướng" (KTPM: phát triển phần mềm/game; TTDPT: ba hướng ngành) chỉ là phân nhóm tổ chức; không tạo yêu cầu tối thiểu riêng. ATTT là ngoại lệ có nguồn hỗ trợ: sinh viên *chọn một trong hai chuyên ngành* (An ninh mạng / An ninh lượng tử), mỗi bên tối thiểu 9 TC, NT409 bắt buộc nếu chọn lượng tử.\n')
    A('### 6.3 Đường tốt nghiệp\n')
    rows = []
    for c in curs:
        rows.append([c['short'], ' · '.join('%s (%s)' % (p['pathway_id'], p['verification_status']) for p in c['pathways']), '; '.join('%s' % k['course_codes'] for k in c['companions']) or '—'])
    A(md_table(['CT', 'Đường tốt nghiệp (trạng thái xác minh)', 'Môn đi kèm bắt buộc'], rows))
    A('\nCác đường là phương án thay thế (`choose_one_pathway`), không cộng dồn. Với TMDT, HTTT, KTMT, TKVM, TTNT, KHMT quan hệ "chọn một" giữa KLTN và đồ án doanh nghiệp là *suy ra* (cả hai 10 TC, đều "Tự chọn"); đường "Đồ án + chuyên đề" chỉ là ứng viên chưa có quy tắc (`unresolved`). Điều kiện "đủ điều kiện theo quy chế của Trường" được giữ là tham chiếu ngoài (`computable: false`).\n')
    A('### 6.4 Môn đặc biệt\n')
    A('ME001, PE231, PE232 được giữ nguyên (0 TC hoặc "Tính riêng") và có một `special_requirement` mỗi chương trình; việc có tính vào khối/GPA hay không là *unresolved* (ISS-GLB-002).\n')
    A('## 7. Những mục cần xác minh thủ công (ưu tiên)\n')
    pr = [i for i in unres if i['severity'] in ('HIGH', 'CRITICAL')] + [i for i in unres if i['severity'] == 'MEDIUM']
    A(md_table(['Ưu tiên', 'ID', 'Mức', 'Nội dung', 'Cần xác nhận'], [[n + 1, i['issue_id'], i['severity'], i['title'], i['suggested_action'] or '—'] for n, i in enumerate(pr)]))
    A('\n## 8. Đánh giá khả năng import vào MyUIT\n')
    A('**Sẵn sàng import:** catalog mã môn (`shared/courses.json`); membership có `credit_status = ok` trong các khối khớp số học (đại cương, cơ sở ngành, khối bắt buộc khác); cấu trúc nhóm có nguồn; khe PET/IEL; yêu cầu tối thiểu nhóm tự chọn có `source_supported`.\n')
    A('**Import được ở dạng provisional:** môn có `classification_basis = inferred_from_structure`; nhóm con có `parent_inferred = true`; đường tốt nghiệp suy ra; môn có `credit_status = partial_total_only`; tên/chương trình provisional theo tên file.\n')
    A('**Cần review thủ công trước khi dùng:** HTTT khối CN; TTDPT chuyên ngành 28/32; KTPM danh sách chuyên đề (SE409); KTMT/TKVM/TTNT/KHMT cấu trúc cha-con; KTPM MM225; MMTTTDL "4 môn (12 TC)"; công thức X/Y của KHDL và CNTT.\n')
    A('**Chưa sẵn sàng cho tính toán học vụ:** tổng tín chỉ chương trình (trừ TTDPT 120); hoàn thành khối HTTT/CN; chuyên ngành tự chọn của TTDPT; đường "Đồ án + chuyên đề" của 6 file dạng bảng và danh sách chuyên đề KTPM; tập môn tự chọn tự do của TMDT/HTTT/KTMT/TKVM/ATTT/KTPM (danh sách chỉ gợi ý hoặc không có); GPA của môn đặc biệt; quy đổi mã theo khóa; mọi logic theo khóa/phiên bản (chưa có dữ liệu).\n')
    A('Không có học kỳ, năm học hoặc lộ trình được tạo ra; không dùng nguồn ngoài; không import vào MyUIT.\n')
    os.makedirs(OUT + '/review', exist_ok=True)
    open(OUT + '/review/data-quality-report.md', 'w', encoding='utf-8').write('\n'.join(L))
    # README
    R_ = r'''# myuit-curriculum-cleaned — tài liệu và bàn giao kỹ thuật

Dữ liệu trung gian đã làm sạch từ 12 file chương trình đào tạo UIT. **Chưa import vào MyUIT**; chờ review.

## Cấu trúc thư mục
```
curricula/<slug>.json     12 file, mỗi chương trình tự chứa đủ (nhóm, môn, yêu cầu, đường tốt nghiệp, issue)
shared/courses.json       catalog toàn cục (464 mã): tên quan sát, tín chỉ quan sát, xung đột
shared/knowledge-groups.json        chỉ mục phẳng các nhóm
shared/curriculum-requirements.json chỉ mục các requirement (đối tượng đầy đủ ở curricula/*.json)
shared/course-cross-reference.json  loại môn theo chương trình, cùng tên khác mã, mã cũ còn xuất hiện
review/data-quality-report.md       báo cáo tiếng Việt
review/unresolved-issues.json       issue cần người xác minh (sắp theo mức độ)
review/all-issues.json              toàn bộ issue (toàn cục + từng chương trình)
review/cross-program-conflicts.json xung đột tên/tín chỉ/loại môn giữa chương trình
review/source-traceability.json     đối soát nguồn→output theo file, bằng chứng của quy tắc/số tín chỉ khai báo
validation/validation-summary.json  kết quả kiểm định thực sự đã chạy
validation/curriculum-statistics.json
```
Đã đơn giản hóa so với bố cục đề xuất: `curriculum-requirements.json` và `knowledge-groups.json` chỉ là chỉ mục để tránh trùng dữ liệu; nguồn sự thật nằm trong `curricula/*.json`.

## Cách đọc `curricula/<slug>.json`
| Khóa | Ý nghĩa |
|---|---|
| `program` | Tên chương trình **provisional** (từ tên file; `name_corroboration` là môn "Giới thiệu ngành…" nếu có). `cohort`, `version`, `specialization` = null (nguồn không nêu). |
| `knowledge_groups` | Cây nhóm. `declared_credits` là số khai báo trong nguồn; `calculated` và `credit_check` là số tính riêng. `parent_inferred = true` nghĩa là quan hệ cha-con suy ra. `structural_kind`: `block` (có môn bắt buộc), `pool` (danh sách tự chọn), `pathway`, `special_separate`, `summary_listing`... |
| `course_memberships` | Một bản ghi cho mỗi mã môn trong chương trình. `course_type`: `compulsory`, `elective`, `free_elective`, `graduation_option`, `conditional` (khe A hoặc B), `unknown`. `classification_basis` cho biết nhãn là từ nguồn (`explicit_label`) hay suy ra. `occurrences[]` giữ mọi lần xuất hiện kèm dòng nguồn và `raw_text`. |
| `alternative_slots` | Khe "A hoặc B". Tín chỉ của khe tính **một lần**. |
| `requirements` | Quy tắc có cấu trúc (xem dưới). |
| `graduation_pathways` | `mode = choose_one_pathway`; mỗi pathway có `required_course_codes`, `choose_courses`, `conditions`, `source`, `verification_status`. |
| `equivalence_rules` | Quy đổi mã cũ→mới và quy tắc Anh văn (KHDL, CNTT). |
| `placeholders` | Dòng không phải môn (không mã, `MM***`, `*`). |
| `notes` | Mọi dòng văn bản tường thuật, kèm nhóm và số dòng. |
| `totals` | Tổng khai báo (chỉ TTDPT) và tổng suy diễn các khối; **không** phải tổng chính thức. |
| `validation` | Trạng thái, danh sách issue, đối soát dòng nguồn. |

### Quy ước giá trị
- Tín chỉ thiếu = `null` + `credit_status` (`ok`, `missing`, `partial_total_only`, `special_separate`, `placeholder_nonnumeric`). Không bao giờ dùng 0 thay cho thiếu. `0` chỉ khi nguồn ghi 0.
- `verification_status`: `source_supported` / `inferred_needs_review` / `needs_review` / `unresolved`.
- `resolution_status` của issue: `needs_human_verification` / `normalized_safe` / `informational`.
- Số dòng là 1-based và khớp file gốc.

### Loại requirement đang dùng
`minimum_credits` (kèm `semantics`: `declared_block_total`, `elective_minimum`, `free_elective_minimum`, `declared_program_total`), `choose_one_course`, `choose_n_courses`, `minimum_course_count`, `choose_one_pathway` (tốt nghiệp và chọn chuyên ngành ATTT), `required_course`, `special_requirement`, `unresolved_requirement`. Môn bắt buộc không có bản ghi `required_course` riêng: chính `course_type = compulsory` trong membership (cùng `classification_basis`) là quy tắc; chỉ ATTT có `required_course` có điều kiện (NT409).

## Bàn giao cho giai đoạn implement (gợi ý, không bắt buộc)
- **Định danh chương trình:** `curriculum_id` là slug tên ngành, provisional. Khi có khóa/phiên bản, thêm vào khóa tự nhiên (curriculum_id + cohort/version); đừng bịa giá trị.
- **Định danh môn:** `course_code` là khóa của `Course`; tên/tín chỉ theo chương trình nằm ở `CurriculumCourse`. Cùng mã có thể khác tên (IT012, NT120), khác LT/TH (INI01) hoặc khác loại môn giữa chương trình; điều này hợp lệ.
- **Nhóm:** `CurriculumGroup` với `parent_group_id`; khóa là `(curriculum_id, group_id)`. Không giả định các ngành có chung nhóm.
- **Yêu cầu:** nên import `requirements` và `graduation_pathways` nguyên cấu trúc; `eligible_set_status` = `closed_in_source` / `incomplete_listing` / `none_listed` / `open_list_per_faculty`.
- **Khe lựa chọn:** không cộng tín chỉ các tùy chọn; dùng `slot_credits`.
- **Đường tốt nghiệp:** chỉ một đường được tính; không cộng. Điều kiện `external_regulation_reference` là `computable: false`.
- **Không đếm trùng:** một môn có nhiều occurrence vẫn là một membership; môn ở `summary_listing` không cộng thêm. Một môn hoàn thành chỉ thỏa nhiều requirement khi quy tắc cho phép (ví dụ TTDPT quy định chuyên đề không tính vào chuyên ngành tự chọn).
- **An toàn khi import:** (1) bỏ qua requirement `unresolved`/`needs_review` trong tính toán tiến độ, (2) coi `inferred_from_structure` là provisional, (3) không dùng `totals.derived_sum_of_declared_top_level_blocks` như tổng chính thức, (4) không tự điền tín chỉ thiếu (MM225), (5) giữ `issue_ids` để hiển thị cảnh báo.
- **Tương lai thay đổi:** schema không mã cứng số học kỳ, số nhóm hay mô hình tốt nghiệp.

## Kiểm định
`validation/validation-summary.json` ghi lại các kiểm tra đã thực sự chạy (parse JSON, tham chiếu toàn vẹn, round-trip mã môn với nguồn, đối soát dòng, các ca kiểm thử KTPM/HTTT/TTDPT, không có trường học kỳ). Chạy lại bằng `python3 validate.py` (kèm trong `tools/`).
'''
    open(OUT + '/README.md', 'w', encoding='utf-8').write(R_)
    os.makedirs(OUT + '/tools', exist_ok=True)
    for f in ('p1_parse.py', 'p2_specs.py', 'p3_analysis.py', 'p4_build.py', 'p5_write.py', 'p6_report.py', 'validate.py'):
        shutil.copy('/home/claude/build/' + f, OUT + '/tools/' + f)
    return curs, issues, gl, unres

if __name__ == '__main__':
    main2()
    print('report written')
