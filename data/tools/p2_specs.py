# -*- coding: utf-8 -*-
from p1_parse import *

def S_KHDL():
    return [
        H('6.3 Khối kiến thức giáo dục đại cương', 'general', 'Khối kiến thức giáo dục đại cương', None, 'compulsory', 45, tbasis='inferred_from_structure'),
        H('6.4 Khối kiến thức giáo dục chuyên nghiệp', 'professional', 'Khối kiến thức giáo dục chuyên nghiệp', None, None, 72),
        H('6.4.1 Nhóm các môn học cơ sở ngành', 'foundation', 'Nhóm các môn học cơ sở ngành', 'professional', 'compulsory', 42, tbasis='section_text_bat_buoc'),
        H('6.4.2 Nhóm các môn học chuyên ngành', 'specialization', 'Nhóm các môn học chuyên ngành', 'professional', None, 30),
        H('6.4.2.1 Hướng dẫn', 'specialization_guidance', 'Hướng dẫn sinh viên chọn các môn học chuyên ngành', 'specialization', None, None, sub=True, role='narrative_only'),
        H('6.4.2.2 Nhóm các môn học chuyên ngành tự chọn', 'specialization_elective', 'Nhóm các môn học chuyên ngành tự chọn', 'specialization', 'elective', 24, tbasis='heading_text'),
        H('Nhóm môn học về Phân tích dữ liệu', 'se_data_analysis', 'Nhóm môn học về Phân tích dữ liệu', '@c', 'elective', None, 'eq', sub=True, tbasis='heading_text'),
        H('Nhóm môn học về Mô hình hóa dữ liệu', 'se_data_modeling', 'Nhóm môn học về Mô hình hóa dữ liệu', '@c', 'elective', None, 'eq', sub=True, tbasis='heading_text'),
        H('Nhóm môn học về Toán cho Khoa học dữ liệu', 'se_math_for_ds', 'Nhóm môn học về Toán cho Khoa học dữ liệu', '@c', 'elective', None, 'eq', sub=True, tbasis='heading_text'),
        H('Nhóm môn học bổ túc kiến thức', 'se_supplementary', 'Nhóm môn học bổ túc kiến thức về dữ liệu, phần mềm, kỹ năng nghiên cứu khoa học và đổi mới sáng tạo', '@c', 'elective', None, sub=True, tbasis='heading_text'),
        H('6.4.2.3 Nhóm các môn học tự chọn tự do', 'free_elective', 'Nhóm các môn học tự chọn tự do', 'specialization', 'free_elective', 6, tbasis='heading_text'),
        H('6.5 Khối kiến thức tốt nghiệp', 'graduation', 'Khối kiến thức tốt nghiệp', None, None, 12),
        H('6.5.1 Thực tập tốt nghiệp', 'graduation_internship', 'Thực tập tốt nghiệp', 'graduation', 'compulsory', 2, tbasis='section_text_bat_buoc'),
        H('6.5.2 Hình thức 1', 'pathway_thesis', 'Hình thức 1: Khóa luận tốt nghiệp', 'graduation', 'graduation_option', 10, role='pathway', tbasis='section_heading'),
        H('6.5.3 Hình thức 2', 'pathway_project_seminar', 'Hình thức 2: Chuyên đề tốt nghiệp và Đồ án tốt nghiệp', 'graduation', 'graduation_option', 10, role='pathway', tbasis='section_heading', basis='derived_sum_4_plus_6'),
        H('6.5.4 Hình thức 3', 'pathway_enterprise_project', 'Hình thức 3: Đồ án tốt nghiệp tại doanh nghiệp', 'graduation', 'graduation_option', 10, role='pathway', tbasis='section_heading'),
        H('6.6 Quy định đối với sinh viên từ khóa 2023 về trước', 'transition_rules', 'Quy định đối với sinh viên từ khóa 2023 về trước', None, None, None, role='transition'),
    ]

def S_CNTT():
    return [
        H('6.3. Khối kiến thức giáo dục đại cương', 'general', 'Khối kiến thức giáo dục đại cương', None, 'compulsory', 45, tbasis='inferred_from_structure'),
        H('Giáo dục thể chất – Giáo dục Quốc phòng', 'pe_defense', 'Giáo dục thể chất – Giáo dục Quốc phòng', '@c', 'special_separate', None, 'eq', sub=True, role='special_separate', tbasis='explicit_label_tinh_rieng'),
        H('6.4. Khối kiến thức giáo dục chuyên nghiệp', 'professional', 'Khối kiến thức giáo dục chuyên nghiệp', None, None, 73),
        H('6.4.1. Nhóm các môn học cơ sở ngành', 'foundation', 'Nhóm các môn học cơ sở ngành', 'professional', 'compulsory', 53, tbasis='section_text_bat_buoc'),
        H('Phần 1:', 'foundation_part1', 'Phần 1', 'foundation', 'compulsory', 25, tbasis='heading_text'),
        H('Phần 2:', 'foundation_part2', 'Phần 2', 'foundation', 'compulsory', 28, tbasis='heading_text'),
        H('6.4.2. Nhóm các môn học chuyên ngành', 'specialization', 'Nhóm các môn học chuyên ngành', 'professional', None, 20),
        H('6.4.2.1. Hướng dẫn', 'specialization_guidance', 'Hướng dẫn sinh viên chọn các môn học chuyên ngành', 'specialization', None, None, sub=True, role='narrative_only'),
        H('6.4.2.2. Nhóm các môn học chuyên ngành tự chọn', 'specialization_elective', 'Nhóm các môn học chuyên ngành tự chọn', 'specialization', 'elective', 14, tbasis='heading_text'),
        H('Nhóm các môn học về Công nghệ số', 'se_digital_tech', 'Nhóm các môn học về Công nghệ số', '@c', 'elective', None, 'eq', sub=True, tbasis='heading_text'),
        H('Nhóm các môn học về Khoa học thông tin', 'se_information_science', 'Nhóm các môn học về Khoa học thông tin', '@c', 'elective', None, 'eq', sub=True, tbasis='heading_text'),
        H('Nhóm các môn học tăng cường kỹ năng nghiên cứu khoa học', 'se_research_innovation', 'Nhóm các môn học tăng cường kỹ năng nghiên cứu khoa học và đổi mới sáng tạo', '@c', 'elective', None, sub=True, tbasis='heading_text'),
        H('6.4.2.3. Tự chọn tự do', 'free_elective', 'Tự chọn tự do', 'specialization', 'free_elective', 6, tbasis='heading_text'),
        H('6.5. Khối kiến thức tốt nghiệp', 'graduation', 'Khối kiến thức tốt nghiệp', None, None, 12),
        H('6.5.1. Thực tập tốt nghiệp', 'graduation_internship', 'Thực tập tốt nghiệp', 'graduation', 'compulsory', 2, tbasis='section_text_bat_buoc'),
        H('6.5.2. Hình thức 1', 'pathway_thesis', 'Hình thức 1: Khóa luận tốt nghiệp', 'graduation', 'graduation_option', 10, role='pathway', tbasis='section_heading'),
        H('6.5.3. Hình thức 2', 'pathway_project_seminar', 'Hình thức 2: Chuyên đề tốt nghiệp và Đồ án tốt nghiệp', 'graduation', 'graduation_option', 10, role='pathway', tbasis='section_heading', basis='derived_sum_4_plus_6'),
        H('6.5.4. Hình thức 3', 'pathway_enterprise_project', 'Hình thức 3: Đồ án tốt nghiệp tại doanh nghiệp', 'graduation', 'graduation_option', 10, role='pathway', tbasis='section_heading'),
        H('6.6. Quy định đối với sinh viên từ khóa 2025 trở về trước', 'transition_rules', 'Quy định đối với sinh viên từ khóa 2025 trở về trước', None, None, None, role='transition'),
    ]

def _net_common(spec_choice=False):
    s = [
        H('Khối kiến thức giáo dục đại cương', 'general', 'Khối kiến thức giáo dục đại cương', None, 'compulsory', 49, 'eq', tbasis='inferred_from_structure'),
        H('Giáo dục thể chất – Giáo dục quốc phòng', 'pe_defense', 'Giáo dục thể chất – Giáo dục quốc phòng', '@c', 'special_separate', None, 'eq', sub=True, role='special_separate', tbasis='explicit_label_tinh_rieng'),
        H('Các môn học khác', 'general_other', 'Các môn học khác', '@c', 'compulsory', None, 'eq', sub=True, tbasis='inferred_from_structure'),
        H('Khối kiến thức giáo dục chuyên nghiệp', 'professional', 'Khối kiến thức giáo dục chuyên nghiệp', None, None, None, 'eq'),
        H('Nhóm các môn học cơ sở ngành', 'foundation', 'Nhóm các môn học cơ sở ngành', 'professional', 'compulsory', None, 'eq', tbasis='section_text_bat_buoc'),
    ]
    return s

def S_MMT():
    s = _net_common()
    s[4]['declared'] = 51
    s += [
        H('Nhóm các môn học chuyên ngành', 'specialization', 'Nhóm các môn học chuyên ngành', 'professional', 'elective', 12, 'eq', tbasis='section_text_chon'),
        H('Nhóm môn học tự chọn', 'free_elective', 'Nhóm môn học tự chọn (tự chọn tự do)', 'professional', 'free_elective', 6, 'eq', tbasis='section_text_chon'),
        H('Danh sách môn tự chọn thuộc ngành MMT&TTDL được khuyến nghị', 'free_elective_recommended', 'Danh sách môn tự chọn thuộc ngành MMT&TTDL được khuyến nghị', 'free_elective', 'free_elective', None, sub=True, tbasis='heading_text'),
        H('Khối kiến thức tốt nghiệp', 'graduation', 'Khối kiến thức tốt nghiệp', None, None, None, 'eq'),
        H('Thực tập doanh nghiệp, đồ án', 'graduation_internship_project', 'Thực tập doanh nghiệp, đồ án', 'graduation', 'compulsory', None, 'eq', tbasis='inferred_from_structure'),
        H('Khóa luận tốt nghiệp', 'pathway_thesis', 'Khóa luận tốt nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading'),
        H('Đồ án thực tập tại doanh nghiệp', 'pathway_enterprise_project', 'Đồ án thực tập tại doanh nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading', basis='table_row_credits'),
        H('Nhóm các môn học chuyên đề tốt nghiệp', 'pathway_project_seminar', 'Nhóm các môn học chuyên đề tốt nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading'),
        H('Danh sách môn học chuyên đề tốt nghiệp tự chọn thuộc ngành', 'recommended_seminars', 'Danh sách môn học chuyên đề tốt nghiệp tự chọn được khuyến nghị', 'pathway_project_seminar', 'graduation_option', None, sub=True, tbasis='heading_text'),
    ]
    return s

def S_ATTT():
    s = _net_common()
    s[4]['declared'] = 53
    s += [
        H('Nhóm các môn học chuyên ngành', 'specialization', 'Nhóm các môn học chuyên ngành', 'professional', None, None, 'eq', role='specialization_choice'),
        H('Chuyên ngành An ninh mạng', 'spec_network_security', 'Chuyên ngành An ninh mạng', 'specialization', 'elective', 9, 'eq', nth=2, tbasis='heading_text'),
        H('Chuyên ngành An ninh lượng tử', 'spec_quantum_security', 'Chuyên ngành An ninh lượng tử', 'specialization', 'elective', 9, 'eq', nth=2, tbasis='heading_text'),
        H('Nhóm môn học tự chọn', 'free_elective', 'Nhóm môn học tự chọn (tự chọn tự do)', 'professional', 'free_elective', 6, 'eq', tbasis='section_text_chon'),
        H('Khối kiến thức tốt nghiệp', 'graduation', 'Khối kiến thức tốt nghiệp', None, None, None, 'eq'),
        H('Thực tập doanh nghiệp, đồ án', 'graduation_internship_project', 'Thực tập doanh nghiệp, đồ án', 'graduation', 'compulsory', None, 'eq', tbasis='inferred_from_structure'),
        H('Khóa luận tốt nghiệp', 'pathway_thesis', 'Khóa luận tốt nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading'),
        H('Đồ án thực tập tại doanh nghiệp', 'pathway_enterprise_project', 'Đồ án thực tập tại doanh nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading', basis='table_row_credits'),
        H('Nhóm các môn học chuyên đề tốt nghiệp', 'pathway_project_seminar', 'Nhóm các môn học chuyên đề tốt nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading'),
        H('Danh sách môn học chuyên đề tốt nghiệp tự chọn thuộc ngành', 'recommended_seminars', 'Danh sách môn học chuyên đề tốt nghiệp tự chọn được khuyến nghị', 'pathway_project_seminar', 'graduation_option', None, sub=True, tbasis='heading_text'),
    ]
    return s

def S_KTPM():
    return [
        H('Khối kiến thức giáo dục đại cương', 'general', 'Khối kiến thức giáo dục đại cương', None, 'compulsory', 43, 'eq', tbasis='inferred_from_structure'),
        H('Giáo dục thể chất – Giáo dục quốc phòng', 'pe_defense', 'Giáo dục thể chất – Giáo dục quốc phòng', '@c', 'special_separate', None, 'eq', sub=True, role='special_separate', tbasis='explicit_label_tinh_rieng'),
        H('Nhóm các môn học cơ sở ngành', 'foundation', 'Nhóm các môn học cơ sở ngành', None, None, 49, 'eq'),
        H('Bắt buộc: 41 TC', 'foundation_required', 'Bắt buộc', 'foundation', 'compulsory', 41, tbasis='heading_text'),
        H('Tự chọn: sinh viên tích lũy tối thiểu 8TC', 'foundation_elective', 'Tự chọn', 'foundation', 'elective', 8, tbasis='heading_text'),
        H('Hướng Phát triển phần mềm', 'software_development', 'Hướng Phát triển phần mềm', '@c', 'elective', None, 'eq', sub=True, prefix=True, role='direction', tbasis='section_text_tu_chon'),
        H('Hướng phát triển Game', 'game_development', 'Hướng Phát triển Game', '@c', 'elective', None, 'eq', sub=True, prefix=True, role='direction', tbasis='section_text_tu_chon'),
        H('Nhóm các môn học tự chọn chuyên ngành: 16TC', 'specialization_elective', 'Nhóm các môn học tự chọn chuyên ngành', None, 'elective', 16, tbasis='heading_text'),
        H('Nhóm các môn học khác', 'other_courses', 'Nhóm các môn học khác', None, 'compulsory', None, 'eq', tbasis='inferred_from_structure'),
        H('Khối kiến thức tốt nghiệp', 'graduation', 'Khối kiến thức tốt nghiệp', None, None, None, 'eq'),
        H('Thực tập', 'graduation_internship', 'Thực tập', 'graduation', 'compulsory', None, 'eq', tbasis='inferred_from_structure'),
        H('Nhóm các môn học đồ án', 'graduation_project_group', 'Nhóm các môn học đồ án', 'graduation', 'unknown', None, 'eq', tbasis='not_stated'),
        H('Khóa luận tốt nghiệp', 'pathway_thesis', 'Khóa luận tốt nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading'),
        H('Đồ án tốt nghiệp tại doanh nghiệp', 'pathway_enterprise_project', 'Đồ án tốt nghiệp tại doanh nghiệp', 'graduation', 'graduation_option', 10, 'eq', role='pathway', tbasis='section_heading'),
        H('Nhóm gồm Đồ án tốt nghiệp và các môn học chuyên đề tốt nghiệp', 'pathway_project_seminar', 'Nhóm gồm Đồ án tốt nghiệp và các môn học chuyên đề tốt nghiệp', 'graduation', 'graduation_option', None, 'eq', role='pathway', tbasis='section_heading'),
    ]

SPECS = {'KHDL': S_KHDL, 'CNTT': S_CNTT, 'MMTTTDL': S_MMT, 'ATTT': S_ATTT, 'KTPM': S_KTPM}

def run_all():
    curs = []
    for fi in FILES:
        cur = new_cur(fi)
        if fi[3] == 'A': parse_A(cur)
        elif fi[3] == 'D': parse_D(cur)
        else: parse_engine(cur, SPECS[fi[4]]())
        curs.append(cur)
    return curs

if __name__ == '__main__':
    for cur in run_all():
        lc = Counter(cur['line_class'].values())
        nb = sum(1 for l in cur['lines'] if l.strip())
        print(cur['short'], 'lines', len(cur['lines']), 'nonblank', nb, 'occ', len(cur['occ']), 'groups', len(cur['groups']), dict(lc))
        un = [ln for ln in range(1, len(cur['lines']) + 1) if ln not in cur['line_class']]
        if un: print('  UNCLASSIFIED/missing', un[:10], [cur['lines'][u-1] for u in un[:5]])
        bad = [ln for ln, c in cur['line_class'].items() if c == 'UNCLASSIFIED']
        if bad: print('  BAD', [(b, cur['lines'][b-1]) for b in bad[:10]])
