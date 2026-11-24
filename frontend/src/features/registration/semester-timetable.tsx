'use client';
import { useState } from 'react';
import { ACADEMIC_PERIODS } from '@/domain/timetable/academic-periods';
import {
  clusterPatterns,
  periodLabel,
  referenceClock,
  semesterPatterns,
  type SemesterEvent,
} from '@/domain/timetable/semester-timetable';
import type { PlannerSection } from '@/domain/registration-plans/registration-planner';
import { Modal } from '../../components/ui';
import { UniversityClassCard } from '../calendar/university-class-card';
import { AcademicPeriodLabel } from '../../components/ui/academic-period-label';
import { AcademicTimetableCell } from '../../components/ui/academic-timetable-cell';

const dayLabel = (weekday: number) =>
  weekday === 7 ? 'Chủ nhật' : weekday ? `Thứ ${weekday + 1}` : 'Chưa rõ thứ';
const dateLabel = (date: string) =>
  date ? date.split('-').reverse().join('/') : 'Chưa rõ';
export function SemesterTimetable({
  sections,
  events,
  conflictIds,
  includeSunday = false,
  differentCodes = [],
}: {
  sections: PlannerSection[];
  events: SemesterEvent[];
  conflictIds: string[];
  includeSunday?: boolean;
  differentCodes?: string[];
}) {
  const [detailIds, setDetailIds] = useState<string[] | null>(null);
  const [sectionDetail, setSectionDetail] = useState<PlannerSection | null>(
    null,
  );
  const patterns = semesterPatterns(sections, events);
  const detail = detailIds
    ? patterns.filter((p) => detailIds.includes(p.id))
    : null;
  const clusters = clusterPatterns(patterns);
  const exceptions = patterns.filter((p) => p.exception);
  const unresolved = sections.filter((s) => s.scheduleStatus !== 'fixed');
  const conflicts = new Set(conflictIds);
  function block(
    pattern: (typeof patterns)[number],
    grouped: boolean,
    availablePeriods: number,
  ) {
    const { section } = pattern;
    const conflicting = pattern.events.some((e) => conflicts.has(e.id));
    const dates = [...new Set(pattern.events.map((e) => e.date))].sort();
    const note =
      grouped || section.weekInterval > 1
        ? (section.weekInterval > 1
            ? 'Cách ' +
              (section.weekInterval === 2 ? '' : section.weekInterval + ' ') +
              'tuần · '
            : '') + (dates.length ? dates.length + ' buổi' : 'Xem ngày học')
        : undefined;
    return (
      <UniversityClassCard
        className={differentCodes.includes(section.code) ? 'comparison-different' : ''}
        key={pattern.id}
        section={section}
        periods={pattern.periods}
        location={pattern.location}
        conflicting={conflicting}
        availablePeriods={availablePeriods}
        note={note}
        label={
          (section.format === 'manual'
            ? section.name
            : section.code + ' · ' + section.name) +
          ' · ' +
          dayLabel(pattern.weekday) +
          ' · ' +
          periodLabel(pattern.periods) +
          (conflicting ? ' · Trùng giờ thực tế' : '')
        }
        onClick={() => setDetailIds([pattern.id])}
      />
    );
  }
  return (
    <>
      <p className="semester-caption">
        Toàn học kỳ · bấm lớp để xem ngày học cụ thể
      </p>
      <p className="semester-mobile-hint">
        Vuốt ngang bảng để xem đủ Thứ 2–Thứ 7.
      </p>
      <div
        className="semester-scroll"
        role="region"
        aria-label="Bảng thời khóa biểu học kỳ, cuộn ngang trên màn hình nhỏ"
        tabIndex={0}
      >
        <table className="semester-table">
          <caption className="sr-only">
            Thời khóa biểu học kỳ: 10 tiết, từ Thứ 2 đến Thứ 7. Các lịch dùng
            chung khung tiết được xếp cùng ô.
          </caption>
          <colgroup>
            <col className="semester-period-column" />
            {Array.from({ length: includeSunday ? 7 : 6 }, (_, i) => (
              <col key={i} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Tiết</th>
              {Array.from({ length: includeSunday ? 7 : 6 }, (_, i) => (
                <th scope="col" key={i}>
                  {i === 6 ? 'Chủ nhật' : `Thứ ${i + 2}`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ACADEMIC_PERIODS.map((period) => (
              <tr
                key={period.number}
                className={period.number === 6 ? 'semester-afternoon' : ''}
              >
                <th scope="row">
                  <AcademicPeriodLabel period={period} />
                </th>
                {Array.from({ length: includeSunday ? 7 : 6 }, (_, i) => {
                  const cluster = clusters.find(
                    (c) =>
                      c.weekday === i + 1 &&
                      c.first <= period.number &&
                      c.last >= period.number,
                  );
                  if (cluster && cluster.first !== period.number) return null;
                  return (
                    <AcademicTimetableCell
                      key={i}
                      span={cluster ? cluster.last - cluster.first + 1 : 1}
                    >
                      {cluster && (
                        <>
                          {cluster.patterns.length > 1 && (
                            <p className="semester-shared-label">
                              {cluster.patterns.length} lịch chung khung tiết
                            </p>
                          )}
                          {cluster.patterns
                            .slice(0, 2)
                            .map((p) =>
                              block(
                                p,
                                cluster.patterns.length > 1,
                                (cluster.last - cluster.first + 1) /
                                  Math.min(cluster.patterns.length, 2),
                              ),
                            )}
                          {cluster.patterns.length > 2 && (
                            <button
                              className="semester-more"
                              onClick={() =>
                                setDetailIds(cluster.patterns.map((p) => p.id))
                              }
                            >
                              Xem tất cả {cluster.patterns.length} lịch
                            </button>
                          )}
                        </>
                      )}
                    </AcademicTimetableCell>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!!exceptions.length && (
        <div className="semester-exceptions">
          <h3>Lịch ngoài bảng tiết</h3>
          <p>Lịch Chủ nhật, giờ riêng hoặc tiết ngoài 1–10 được giữ ở đây.</p>
          {exceptions.map((p) => (
            <button key={p.id} onClick={() => setDetailIds([p.id])}>
              <strong>
                {p.section.format === 'manual'
                  ? p.section.name
                  : p.section.code}
              </strong>{' '}
              · {p.exception} · Xem chi tiết
            </button>
          ))}
        </div>
      )}
      {!!unresolved.length && (
        <div className="semester-unscheduled">
          <h3>Lớp chưa có lịch cố định ({unresolved.length})</h3>
          <p>Chưa kiểm tra trùng đầy đủ; các lớp này vẫn thuộc phương án.</p>
          {unresolved.map((s) => (
            <button key={s.code} onClick={() => setSectionDetail(s)}>
              <strong>{s.code}</strong> ·{' '}
              {s.scheduleStatus === 'lecturer_arranged'
                ? 'HT2 · Giảng viên tự sắp xếp'
                : s.scheduleStatus === 'needs_review'
                  ? 'Cần kiểm tra lịch nguồn'
                  : 'Chưa có giờ học'}
              <span>{s.name}</span>
            </button>
          ))}
        </div>
      )}
      <Modal
        open={!!detail}
        onOpenChange={(open) => {
          if (!open) setDetailIds(null);
        }}
        title={
          detail?.length === 1
            ? detail[0]!.section.name
            : 'Các lịch dùng chung khung tiết'
        }
        description="Ngày học thực tế quyết định xung đột. Chung ô trên bảng học kỳ không đồng nghĩa với trùng lịch."
      >
        <div className="semester-detail-list">
          {detail?.map((pattern) => {
            const { section } = pattern;
            const dates = [
              ...new Set(pattern.events.map((e) => e.date)),
            ].sort();
            return (
              <article key={pattern.id} className="semester-detail">
                <h3>
                  {section.format === 'manual' ? section.name : section.code} ·{' '}
                  {section.format === 'manual' ? 'Lớp cá nhân' : section.format}
                </h3>
                <p>{section.name}</p>
                <p>
                  {dayLabel(pattern.weekday)} · {periodLabel(pattern.periods)} ·{' '}
                  {pattern.location || 'Chưa có phòng'}
                </p>
                <p>Giảng viên: {section.lecturer || 'Chưa có thông tin'}</p>
                {referenceClock(pattern.periods) && (
                  <p>Giờ tham chiếu: {referenceClock(pattern.periods)}</p>
                )}
                <p>
                  Giờ buổi học đã lưu: {pattern.start || 'Chưa rõ'}–
                  {pattern.end || 'Chưa rõ'}
                  {section.format !== 'manual'
                    ? ' (Asia/Ho_Chi_Minh)'
                    : ` (${pattern.events[0]?.timezone || 'Giờ nguồn'})`}
                </p>
                <p>
                  Hiệu lực nguồn: {dateLabel(section.startDate)} →{' '}
                  {dateLabel(section.endDate)} ·{' '}
                  {section.weekInterval > 1
                    ? `Mỗi ${section.weekInterval} tuần`
                    : 'Hàng tuần / theo các ngày bên dưới'}
                </p>
                <p>
                  {dates.length
                    ? `${dates.length} ngày học thực tế:`
                    : 'Chưa tải được ngày học. Xem trạng thái tải và thử lại lịch nguồn.'}
                </p>
                <ul className="semester-dates">
                  {dates.map((date) => (
                    <li key={date}>{dateLabel(date)}</li>
                  ))}
                </ul>
                {pattern.exception && <p>{pattern.exception}</p>}
                {section.sheet && (
                  <p className="field-help">
                    Nguồn: {section.sheet}, dòng {section.row}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </Modal>
      <Modal
        open={!!sectionDetail}
        onOpenChange={(open) => {
          if (!open) setSectionDetail(null);
        }}
        title={sectionDetail?.code ?? 'Chi tiết lớp'}
        description="Lớp vẫn nằm trong phương án; chưa có buổi cố định để đưa vào bảng tiết."
      >
        {sectionDetail && (
          <div className="form-stack">
            <p>
              {sectionDetail.name} · {sectionDetail.format}
            </p>
            <p>{sectionDetail.lecturer || 'Chưa có giảng viên'}</p>
            <p>
              {dateLabel(sectionDetail.startDate)} →{' '}
              {dateLabel(sectionDetail.endDate)}
            </p>
            {sectionDetail.meetings.map((m, i) => (
              <p key={i}>
                {dayLabel(m.weekday)} · {periodLabel(m.periods)} · {m.start}–
                {m.end} · {m.location}
              </p>
            ))}
            {sectionDetail.issues.map((issue) => (
              <p key={issue}>{issue}</p>
            ))}
            {sectionDetail.sheet && (
              <p>
                Nguồn: {sectionDetail.sheet}, dòng {sectionDetail.row}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
