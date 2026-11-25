'use client';
import type { RegistrationWorkspaceState } from '@/features/registration/hooks/useRegistrationWorkspace';
import { Check, ChevronRight, Search, Upload } from 'lucide-react';
import { Fragment } from 'react';
type Props = Pick<
  RegistrationWorkspaceState,
  | 'search'
  | 'setSearch'
  | 'filter'
  | 'setFilter'
  | 'source'
  | 'selectedOnly'
  | 'setSelectedOnly'
  | 'sections'
  | 'setImportOpen'
  | 'groups'
  | 'limit'
  | 'expanded'
  | 'chosen'
  | 'sectionValidation'
  | 'setExpanded'
  | 'codes'
  | 'catalogIndex'
  | 'conflictIds'
  | 'busy'
  | 'scheduleLoading'
  | 'scheduleError'
  | 'changeSelection'
>;
export function CourseSelection({
  search,
  setSearch,
  filter,
  setFilter,
  source,
  selectedOnly,
  setSelectedOnly,
  sections,
  setImportOpen,
  groups,
  limit,
  expanded,
  chosen,
  sectionValidation,
  setExpanded,
  codes,
  catalogIndex,
  conflictIds,
  busy,
  scheduleLoading,
  scheduleError,
  changeSelection,
}: Props) {
  return (
    <>
      <section
        className="planner-selection"
        id="planner-selection"
        aria-label="Chọn môn và lớp học"
      >
        <div className="planner-selection-heading">
          <h2>Chọn môn & lớp học</h2>
          <p>Tìm lớp và ghép nhóm LT/TH theo tệp nguồn.</p>
        </div>
        <div className="planner-search">
          <label>
            <span className="sr-only">Tìm môn hoặc lớp</span>
            <Search size={17} />
            <input
              placeholder="Mã môn, tên môn, mã lớp, giảng viên…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Lọc lớp"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Tất cả hình thức</option>
            {source === 'imported' && (
              <>
                <option value="LT">Lý thuyết</option>
                <option value="HT1">Thực hành HT1</option>
                <option value="HT2">Thực hành HT2</option>
                <option value="needs_review">Cần kiểm tra</option>
              </>
            )}
          </select>
          <label className="planner-selected-filter">
            <input
              type="checkbox"
              checked={selectedOnly}
              onChange={(e) => setSelectedOnly(e.target.checked)}
            />
            Chỉ lớp đã chọn
          </label>
        </div>
        <div
          className="planner-course-list"
          role="region"
          aria-label="Danh sách môn học"
          tabIndex={0}
        >
          {!sections.length ? (
            <div className="planner-empty">
              <Upload size={26} />
              <h2>Nhập tệp để chọn lớp</h2>
              <p>Lớp dự kiến được giữ riêng với lịch cá nhân.</p>
              <button
                className="button primary"
                onClick={() => setImportOpen(true)}
              >
                Nhập thời khóa biểu UIT
              </button>
            </div>
          ) : (
            <>
              <div className="planner-result-count">
                {groups.length} môn phù hợp · tối đa {limit} lớp mỗi phương án
              </div>
              {groups.map((group) => {
                const open =
                    expanded[group.code] ??
                    (selectedOnly || (!!search.trim() && groups.length <= 6)),
                  groupChosen = chosen.filter(
                    (s) => s.courseCode === group.code,
                  ),
                  count = groupChosen.length,
                  groupIssues =
                    sectionValidation?.issues.filter((issue) =>
                      groupChosen.some((s) => s.code === issue.code),
                    ) ?? [],
                  groupState =
                    !count || source !== 'imported'
                      ? null
                      : groupIssues.length
                        ? groupIssues.every(
                            (i) => i.kind === 'missing_practice',
                          )
                          ? 'Thiếu TH'
                          : groupIssues.every(
                                (i) => i.kind === 'missing_theory',
                              )
                            ? 'Thiếu LT'
                            : 'Chưa đủ nhóm'
                        : 'Đủ nhóm';
                return (
                  <section
                    className="planner-course"
                    key={group.code}
                    data-selected={count > 0}
                  >
                    <button
                      className="planner-course-heading"
                      aria-expanded={open}
                      onClick={() =>
                        setExpanded((current) => ({
                          ...current,
                          [group.code]: !open,
                        }))
                      }
                    >
                      <ChevronRight
                        size={15}
                        className={open ? 'rotated' : ''}
                      />
                      <span>
                        <strong>
                          {source === 'imported' ? `${group.code} · ` : ''}
                          {group.name}
                        </strong>
                        <small>
                          {group.sections.length} lựa chọn
                          {count ? ` · Đã chọn ${count}` : ''}
                        </small>
                      </span>
                      {groupState && (
                        <span
                          className="planner-group-state"
                          data-tone={groupIssues.length ? 'warning' : 'ready'}
                        >
                          {groupState}
                        </span>
                      )}
                      {count > 0 && <Check size={17} aria-hidden="true" />}
                    </button>
                    {open &&
                      group.sections.map((s, sectionIndex) => {
                        const lecture = chosen.find(
                          (t) =>
                            t.courseCode === s.courseCode &&
                            t.component === 'lecture',
                        );
                        const parent = s.parentClassCode;
                        const relatedIssues =
                          sectionValidation?.issues.filter(
                            (i) => i.code === s.code,
                          ) ?? [];
                        const checked = codes.includes(s.code),
                          conflicting =
                            checked &&
                            (catalogIndex.get(s.code) ?? []).some((o) =>
                              conflictIds.includes(o.id),
                            );
                        return (
                          <Fragment key={s.code}>
                            {source === 'imported' &&
                              parent &&
                              parent !==
                                group.sections[sectionIndex - 1]
                                  ?.parentClassCode && (
                                <h3 className="planner-parent-heading">
                                  Nhóm {parent}
                                </h3>
                              )}
                            <article
                              className={`planner-section ${checked ? 'selected' : ''} ${conflicting ? 'has-conflict' : ''}`}
                              key={s.code}
                            >
                              <label className="planner-section-choice">
                                <input
                                  type="checkbox"
                                  aria-label={`Chọn lớp ${source === 'imported' ? s.code : s.name}`}
                                  checked={checked}
                                  disabled={
                                    busy ||
                                    s.scheduleStatus === 'needs_review' ||
                                    (source === 'imported' &&
                                      (scheduleLoading || !!scheduleError))
                                  }
                                  onChange={() => changeSelection(s.code)}
                                />
                                <span>
                                  <strong>
                                    {source === 'imported' ? s.code : s.name}
                                    {source === 'imported' && (
                                      <span className="planner-section-credits">
                                        {' '}
                                        {s.credits.trim() &&
                                        Number.isFinite(
                                          Number(s.credits.replace(',', '.')),
                                        ) &&
                                        Number(s.credits.replace(',', '.')) >= 0
                                          ? `(${s.credits.trim()} tín)`
                                          : '(chưa rõ tín chỉ)'}
                                      </span>
                                    )}
                                  </strong>
                                  <span className="planner-format">
                                    {s.component === 'lecture'
                                      ? 'LT'
                                      : s.component === 'practice'
                                        ? 'TH'
                                        : s.format === 'manual'
                                          ? 'Lớp cá nhân'
                                          : s.format || 'Chưa rõ hình thức'}
                                  </span>
                                  {s.component === 'practice' &&
                                    s.format &&
                                    s.format !== 'TH' && (
                                      <span className="planner-format">
                                        {s.format}
                                      </span>
                                    )}
                                  {checked && (
                                    <span className="planner-selected-label">
                                      Đã chọn
                                    </span>
                                  )}
                                  {conflicting && (
                                    <span className="planner-conflict-label">
                                      Trùng giờ
                                    </span>
                                  )}
                                </span>
                              </label>
                              <div className="planner-section-info">
                                {s.meetings.map((m, i) => (
                                  <span key={i}>
                                    {m.weekday >= 1 && m.weekday <= 7
                                      ? m.weekday === 7
                                        ? 'Chủ nhật · '
                                        : `Thứ ${m.weekday + 1} · `
                                      : ''}
                                    {m.start && m.end
                                      ? `${m.start}–${m.end}`
                                      : 'Chưa có giờ học'}
                                    {' · '}
                                    {m.location.trim() || 'Chưa có phòng'}
                                  </span>
                                ))}
                                {s.scheduleStatus === 'lecturer_arranged' && (
                                  <span>
                                    Chưa có lịch cố định · Giảng viên tự sắp xếp
                                  </span>
                                )}
                                {!s.meetings.length &&
                                  s.scheduleStatus !== 'lecturer_arranged' && (
                                    <span>Chưa có lịch cố định</span>
                                  )}
                                {s.meetings.length > 0 &&
                                  s.weekInterval > 1 && (
                                    <span className="planner-schedule-note">
                                      {s.weekInterval === 2
                                        ? 'Cách tuần'
                                        : `Mỗi ${s.weekInterval} tuần`}
                                      {
                                        ' · Xem ngày cụ thể trong thời khóa biểu'
                                      }
                                    </span>
                                  )}
                                <span className="planner-section-lecturer">
                                  {s.lecturer.trim() || 'Chưa có giảng viên'}
                                </span>
                                {s.issues.map((issue) => (
                                  <span className="form-error" key={issue}>
                                    {issue}
                                  </span>
                                ))}
                              </div>
                              {s.component === 'practice' && (
                                <p className="planner-compatibility">
                                  {lecture
                                    ? parent === lecture.code &&
                                      lecture.courseCode === s.courseCode
                                      ? `Phù hợp với LT ${lecture.code}`
                                      : `Lớp thực hành ${s.code} không thuộc nhóm lý thuyết ${lecture.code}.`
                                    : `Cần chọn LT ${(parent ?? s.theoryCode) || 'được xác minh'}`}
                                </p>
                              )}
                              {checked && s.practiceRequired && (
                                <button
                                  className="text-link planner-practice-choice"
                                  onClick={() => {
                                    setSearch(s.courseCode);
                                    setFilter('all');
                                    setSelectedOnly(false);
                                    setExpanded((current) => ({
                                      ...current,
                                      [s.courseCode]: true,
                                    }));
                                  }}
                                >
                                  Chọn thực hành nhóm {parent}
                                </button>
                              )}
                              {checked &&
                                relatedIssues.map((issue, i) => (
                                  <p
                                    className="planner-inline-validation"
                                    key={i}
                                  >
                                    {issue.message}
                                  </p>
                                ))}
                            </article>
                          </Fragment>
                        );
                      })}
                  </section>
                );
              })}
              {!groups.length && (
                <p className="planner-empty">
                  Không tìm thấy lớp của môn này trong thời khóa biểu dự kiến
                  hiện tại. Hãy thử đổi từ khóa hoặc bộ lọc; lớp đã chọn vẫn
                  được giữ.
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
