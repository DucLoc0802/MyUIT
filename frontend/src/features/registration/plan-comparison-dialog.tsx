'use client';
import { useEffect, useMemo, useState } from 'react';
import { DateTime } from 'luxon';
import {
  CheckCircle2,
  AlertCircle,
  Minus,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { LocalDatabase } from '@/local-db/database';
import type {
  LocalEvent,
  LocalRegistrationPlan,
  LocalTimetableImport,
} from '@/local-db/types';
import {
  measurePlan,
  recommendPlans,
  comparePlans,
  evaluatePlanWeek,
  comparisonWeek,
  comfortScore,
  type CriterionKey,
  type ComparisonCreditReference,
  type ComparisonPreference,
  type ComparisonState,
  type PlanMetrics,
} from '@/domain/registration-plans/plan-comparison';
import { Modal } from '../../components/ui';
import { SemesterTimetable } from './semester-timetable';
import { getAcademicCatalog } from '@/lib/manual-course-catalog';
import '../calendar/calendar-features.css';

const number = (value: number) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
const dateLabel = (value: string) => value.split('-').reverse().join('/');
const clock = (value: number | null) =>
  value === null
    ? 'Chưa rõ'
    : `${String(Math.floor(Math.round(value) / 60)).padStart(2, '0')}:${String(Math.round(value) % 60).padStart(2, '0')}`;
const states = {
  better: { icon: CheckCircle2, label: 'Tốt hơn' },
  worse: { icon: AlertCircle, label: 'Kém hơn' },
  equal: { icon: Minus, label: 'Ngang nhau' },
  unknown: { icon: HelpCircle, label: 'Chưa thể đối chiếu' },
};
function MetricCell({
  value,
  state,
  scale,
  estimated,
  metric,
  criterion,
}: {
  value: number | null;
  state: ComparisonState;
  scale: boolean;
  estimated: boolean;
  metric: PlanMetrics;
  criterion: CriterionKey;
}) {
  const { icon: Icon, label } = states[state];
  const missingCodes =
    metric.scheduleIssues.map((issue) => issue.code).join(', ') ||
    'phần lịch nguồn chưa đủ';
  let unavailable = 'Chưa rõ',
    reason = '';
  if (value === null) {
    if (criterion === 'credits') {
      unavailable = 'Thiếu tín chỉ';
      reason = `Còn thiếu: ${
        metric.courseDetails
          .filter((c) => c.credits === null)
          .map((c) => c.courseCode)
          .join(', ') || 'lớp chưa có tham chiếu'
      }. Đã biết ${number(metric.knownCredits)} tín chỉ.`;
    }
    if (criterion === 'difficulty') {
      unavailable = 'Chưa có trọng số';
      reason = `Chưa chấm: ${
        metric.courseDetails
          .filter((c) => c.weight === null)
          .map(
            (c) =>
              `${c.courseCode}${c.credits === null ? ' (thiếu tín chỉ)' : ` (${c.credits} tín chỉ)`}`,
          )
          .join(', ') || 'lớp chưa rõ'
      }. Đóng góp đã biết: ${number(metric.rawDifficulty)}.`;
    }
    if (['days', 'twoCourseDays', 'comfort'].includes(criterion)) {
      unavailable = criterion === 'comfort' ? 'Chưa chấm đủ' : 'Chưa đủ lịch';
      if (metric.week && metric.occurrences.length) {
        if (criterion === 'days')
          unavailable = `${metric.breakdown.daily.length} ngày đã biết`;
        if (criterion === 'twoCourseDays')
          unavailable = `${metric.breakdown.daily.filter((d) => d.courses === 2).length} ngày theo lịch đã biết`;
        if (criterion === 'comfort')
          reason = `Phần lịch đã biết: ${number(comfortScore(metric.breakdown.morningPenalty, metric.breakdown.dailyPenalty, metric.breakdown.sixDayPenalty))}/10 (tạm tính). `;
      }
      reason += `Còn thiếu lịch: ${missingCodes}.`;
    }
  }
  return (
    <td className={`comparison-metric comparison-${state}`}>
      <strong>
        {value === null
          ? unavailable
          : `${number(value)}${scale ? ' /10' : ''}`}
      </strong>
      <span className="comparison-indicator">
        <Icon size={14} aria-hidden="true" />
        {label}
      </span>
      {estimated && value !== null && <small>Ước tính từ tín chỉ nguồn</small>}
      {reason && <small>{reason}</small>}
    </td>
  );
}
function ScoreExplanation({
  metric,
  index,
}: {
  metric: PlanMetrics;
  index: number;
}) {
  const b = metric.breakdown;
  return (
    <section>
      <h4>Phương án {index ? 'B' : 'A'}</h4>
      <p>
        Tín chỉ đã biết: {number(metric.knownCredits)};{' '}
        {metric.courseDetails.filter((c) => c.credits === null).length} môn chưa
        rõ tín chỉ. Số môn và tín chỉ tính trên toàn phương án, không nhân theo
        buổi LT/TH.
      </p>
      <ul>
        {metric.courseDetails.map((course) => (
          <li key={course.courseCode}>
            {course.courseCode || 'Chưa rõ mã môn'}:{' '}
            {course.credits === null
              ? 'chưa rõ tín chỉ'
              : `${number(course.credits)} tín chỉ`}{' '}
            →{' '}
            {course.weight === null
              ? 'chưa có trọng số độ khó'
              : `+${number(course.weight)} độ khó`}
            {course.source === 'catalog'
              ? ' (tham khảo lớp khác cùng môn)'
              : course.source === 'conflict'
                ? ' (các giá trị nguồn mâu thuẫn)'
                : ''}
            .{` ${course.note}`}
          </li>
        ))}
      </ul>
      <p>
        Tổng đóng góp độ khó đã biết: {number(metric.rawDifficulty)}
        {metric.difficulty === null
          ? '; chưa thể chấm đầy đủ.'
          : `; giới hạn hiển thị ${number(metric.difficulty)}/10.`}
      </p>
      <p>
        Lịch đã biết trong tuần: {b.morningCourses} môn có buổi bắt đầu trước
        12:00 (−{number(b.morningPenalty)}); tổng phạt theo ngày −
        {number(b.dailyPenalty)}; học đủ Thứ Hai–Thứ Bảy −{b.sixDayPenalty}.
      </p>
      {b.daily.length > 0 && (
        <ul>
          {b.daily.map((day) => (
            <li key={day.date}>
              {dateLabel(day.date)}: {day.courses} môn, buổi đầu{' '}
              {day.firstStart}, phạt −{number(day.penalty)}.
            </li>
          ))}
        </ul>
      )}
      {metric.comfort === null && (
        <p>
          Chưa chấm độ thoải mái do lịch chưa đầy đủ; phần chưa rõ không được
          coi là trống.
        </p>
      )}
      <p>
        {metric.starts0730 ?? 'Chưa rõ'} ngày có buổi đầu lúc 07:30; giờ bắt đầu
        trung bình {clock(metric.averageFirstStart)}.
      </p>
    </section>
  );
}
export function PlanComparisonDialog({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<{
    plans: LocalRegistrationPlan[];
    imports: LocalTimetableImport[];
    events: LocalEvent[];
    creditReferences: ComparisonCreditReference[];
  } | null>(null);
  const [error, setError] = useState(''),
    [aId, setA] = useState(''),
    [bId, setB] = useState('');
  const [mobile, setMobile] = useState(0),
    [weekInput, setWeek] = useState('');
  const [preference, setPreference] =
    useState<ComparisonPreference>('balanced');
  useEffect(() => {
    let active = true;
    void Promise.all([
      LocalDatabase.transaction(
        ['registration_plans', 'timetable_imports', 'events'],
        'readonly',
        async (tx) => ({
          plans: await tx.all<LocalRegistrationPlan>('registration_plans'),
          imports: await tx.all<LocalTimetableImport>('timetable_imports'),
          events: await tx.all<LocalEvent>('events'),
        }),
      ),
      getAcademicCatalog().catch(() => []),
    ])
      .then(([snapshot, creditReferences]) => {
        if (active) {
          setData({ ...snapshot, creditReferences });
          setA(snapshot.plans[0]?.id ?? '');
          setB(snapshot.plans[1]?.id ?? '');
        }
      })
      .catch((e: unknown) => {
        if (active)
          setError(
            e instanceof Error ? e.message : 'Không tải được phương án.',
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const snapshots = useMemo(
    () =>
      !data
        ? []
        : [aId, bId].flatMap((id) => {
            const plan = data.plans.find((p) => p.id === id);
            return plan
              ? [
                  measurePlan(
                    plan,
                    data.imports,
                    data.events,
                    data.creditReferences,
                  ),
                ]
              : [];
          }),
    [data, aId, bId],
  );
  const { firstWeek, lastWeek, week, weekEnd, metrics, comparison } =
    useMemo(() => {
      const dates = snapshots
        .flatMap((m) => m.occurrences.map((o) => o.date))
        .sort();
      const firstWeek = comparisonWeek(dates[0] ?? ''),
        lastWeek = comparisonWeek(dates.at(-1) ?? '');
      const requested = comparisonWeek(weekInput);
      const week =
        requested && requested >= firstWeek && requested <= lastWeek
          ? requested
          : firstWeek;
      const weekEnd = week
        ? DateTime.fromISO(week, { zone: 'UTC' }).plus({ days: 6 }).toISODate()!
        : '';
      const metrics = snapshots.map((m) => evaluatePlanWeek(m, week));
      return {
        firstWeek,
        lastWeek,
        week,
        weekEnd,
        metrics,
        comparison:
          metrics.length === 2 ? comparePlans(metrics[0]!, metrics[1]!) : null,
      };
    }, [snapshots, weekInput]);
  const recommendation = comparison
    ? recommendPlans(metrics[0]!, metrics[1]!, preference, comparison)
    : null;
  const moveWeek = (days: number) =>
    setWeek(
      DateTime.fromISO(week, { zone: 'UTC' }).plus({ days }).toISODate()!,
    );
  return (
    <Modal
      open
      title="So sánh phương án"
      description="Chỉ đọc hai phương án đã lưu; giữ nguyên lựa chọn nháp và xác nhận đăng ký."
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <div className="comparison-panel">
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {!data ? (
          <p>Đang đọc phương án đã lưu…</p>
        ) : data.plans.length < 2 ? (
          <p>Cần ít nhất hai phương án đã lưu để so sánh.</p>
        ) : (
          <>
            <div className="comparison-selectors">
              {[aId, bId].map((id, index) => (
                <label key={index}>
                  Phương án {index ? 'B' : 'A'}
                  <select
                    value={id}
                    onChange={(e) =>
                      index ? setB(e.target.value) : setA(e.target.value)
                    }
                  >
                    {data.plans.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        disabled={p.id === (index ? aId : bId)}
                      >
                        {p.title ?? p.name ?? 'Chưa đặt tên'} ·{' '}
                        {p.updatedAt
                          ? new Date(p.updatedAt).toLocaleDateString('vi-VN')
                          : 'Chưa rõ ngày lưu'}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {comparison && (
              <>
                <div className="comparison-week">
                  <label>
                    Tuần đánh giá
                    <input
                      type="date"
                      value={week}
                      min={firstWeek || undefined}
                      max={
                        lastWeek
                          ? DateTime.fromISO(lastWeek, { zone: 'UTC' })
                              .plus({ days: 6 })
                              .toISODate()!
                          : undefined
                      }
                      disabled={!week}
                      onChange={(e) => setWeek(e.target.value)}
                      aria-describedby="comparison-week-help"
                    />
                  </label>
                  <div className="comparison-week-navigation">
                    <button
                      className="icon-button"
                      aria-label="Tuần trước để so sánh"
                      disabled={!week || week <= firstWeek}
                      onClick={() => moveWeek(-7)}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span>
                      {week
                        ? `${dateLabel(week)} – ${dateLabel(weekEnd)}`
                        : 'Chưa đủ lịch để chọn tuần'}
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Tuần sau để so sánh"
                      disabled={!week || week >= lastWeek}
                      onClick={() => moveWeek(7)}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
                <p className="field-help" id="comparison-week-help">
                  Ngày học và độ thoải mái tính theo tuần Thứ Hai–Chủ nhật đang
                  chọn, giữ lịch cách tuần/HT1. Tín chỉ nguồn là ước tính, chưa
                  xác minh chính thức. Xanh: tốt hơn; đỏ: kém hơn; ngang nhau
                  hoặc thiếu dữ liệu: trung tính.
                </p>
                <table aria-label="So sánh sáu chỉ số">
                  <thead>
                    <tr>
                      <th scope="col">Tiêu chí</th>
                      <th scope="col">Phương án A</th>
                      <th scope="col">Phương án B</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.rows.map((row) => (
                      <tr key={row.key}>
                        <th scope="row">
                          {row.label}
                          <small>
                            {row.better === 'lower'
                              ? 'Thấp hơn tốt hơn'
                              : 'Cao hơn tốt hơn'}
                          </small>
                        </th>
                        {row.values.map((value, index) => (
                          <MetricCell
                            key={index}
                            value={value}
                            state={row.states[index]!}
                            metric={metrics[index]!}
                            criterion={row.key}
                            scale={
                              row.key === 'difficulty' || row.key === 'comfort'
                            }
                            estimated={
                              row.key === 'credits' || row.key === 'difficulty'
                            }
                          />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">Số chỉ số đỏ</th>
                      {comparison.redCounts.map((count, index) => (
                        <td key={index}>
                          <strong>{count}</strong>
                          {!comparison.complete && (
                            <small>
                              Tạm tính trên{' '}
                              {
                                comparison.rows.filter(
                                  (row) => row.states[0] !== 'unknown',
                                ).length
                              }{' '}
                              chỉ số đủ dữ liệu
                            </small>
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr className="comparison-final">
                      <th scope="row">
                        Điểm tổng kết /10
                        <small>Điểm tương đối giữa A và B</small>
                      </th>
                      {comparison.scores.map((score, index) => (
                        <td
                          key={index}
                          className={
                            comparison.scoredWinner === (index ? 'B' : 'A')
                              ? 'comparison-score-winner'
                              : ''
                          }
                        >
                          {score === null ? (
                            <span className="comparison-score-missing">
                              Chưa đủ dữ liệu để chấm điểm
                            </span>
                          ) : (
                            <>
                              <strong>
                                {number(score)}
                                <small> /10</small>
                              </strong>
                              {comparison.scoredWinner ===
                                (index ? 'B' : 'A') && (
                                <span className="comparison-indicator">
                                  <CheckCircle2 size={14} aria-hidden="true" />
                                  Điểm cao hơn
                                </span>
                              )}
                            </>
                          )}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
                {!comparison.complete && (
                  <p className="field-help">
                    Chỉ số thiếu dữ liệu được giữ trung tính. Phương án phải có
                    môn học và đủ sáu chỉ số. Chưa công bố điểm tổng kết để
                    tránh hiểu nhầm 10/10; xem phần giải thích để biết đóng góp
                    đã xác định.
                  </p>
                )}
                <section
                  className="comparison-validation"
                  aria-label="Cảnh báo dữ liệu và tính hợp lệ"
                >
                  <h3>
                    <AlertTriangle size={17} aria-hidden="true" />
                    Dữ liệu và tính hợp lệ
                  </h3>
                  {comparison.loadWarnings.map((text) => (
                    <p className="comparison-caution" key={text}>
                      {text}
                    </p>
                  ))}
                  {metrics[0]!.plan.importId !== metrics[1]!.plan.importId && (
                    <p className="comparison-caution">
                      Hai phương án dùng nguồn lớp khác nhau; chưa tự xem là
                      cùng phiên bản.
                    </p>
                  )}
                  {metrics.map((m, index) => (
                    <div key={m.plan.id}>
                      <strong>Phương án {index ? 'B' : 'A'}: </strong>
                      {m.conflicts.length
                        ? `${m.conflicts.length} xung đột giờ đã xác định trong toàn học kỳ. `
                        : 'Chưa xác định xung đột giờ trong lịch đã biết. '}
                      {m.issues.length > 0 ? (
                        <details open={m.missing > 0 || m.hardInvalid}>
                          <summary>
                            {m.missing ? 'Lịch chưa đủ. ' : ''}
                            {m.hardInvalid ? 'Cần xử lý tính hợp lệ. ' : ''}Xem
                            lưu ý nguồn
                          </summary>
                          <ul>
                            {m.issues.map((issue) => (
                              <li key={issue}>{issue}</li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <span>Ghép LT/TH hợp lệ theo dữ liệu nguồn.</span>
                      )}
                      {m.credits === null && (
                        <p>
                          Chưa đủ tín chỉ nguồn; phần chưa rõ không được tính là
                          0.
                        </p>
                      )}
                      {m.difficulty === null && (
                        <p>
                          Độ khó mới xác định được {number(m.rawDifficulty)}{' '}
                          điểm đóng góp; còn môn chưa có trọng số.
                        </p>
                      )}
                      {m.days === 0 && (
                        <p className="comparison-caution">
                          Tuần này không có buổi học đã biết; không suy rộng
                          thành chất lượng của cả học kỳ.
                        </p>
                      )}
                    </div>
                  ))}
                </section>
                <div className="comparison-recommendation">
                  <label>
                    Ưu tiên
                    <select
                      value={preference}
                      onChange={(e) =>
                        setPreference(e.target.value as ComparisonPreference)
                      }
                    >
                      <option value="days">Số ngày đến trường ít hơn</option>
                      <option value="later">
                        Học trễ hơn (tránh bắt đầu lúc 07:30)
                      </option>
                      <option value="balanced">Cân bằng</option>
                    </select>
                  </label>
                  <p role="status" aria-live="polite">
                    {recommendation?.text}
                  </p>
                  <p className="field-help">
                    Đổi ưu tiên chỉ đổi khuyến nghị, không đổi điểm tổng kết.
                    Điểm cao không xác nhận phương án hợp lệ hoặc đủ điều kiện
                    đăng ký.
                  </p>
                </div>
                <details className="comparison-explanation">
                  <summary>Cách tính điểm và dữ liệu từng môn</summary>
                  <p>
                    Độ khó: môn 2/3/4 tín chỉ đóng góp 1/1,75/2; cộng mỗi môn
                    một lần, giới hạn 10. Môn 1 tín chỉ, từ 5 tín chỉ hoặc chưa
                    rõ tín chỉ chưa có trọng số. LT/TH có cùng giá trị tín chỉ
                    chỉ tính một lần. Nếu số nguồn thiếu hoặc mâu thuẫn, tra giá
                    trị duy nhất trong danh mục môn học của ứng dụng và ghi là
                    ước tính; không tự cộng LT/TH. Còn thiếu thì nêu mã môn.
                  </p>
                  <p>
                    Độ thoải mái bắt đầu từ 10. Phạt theo số môn có buổi trước
                    12:00: 0–1/2/3/4/5/6 môn → 0/1/2/2,5/3/4 điểm; trên 6 tạm
                    giới hạn 4. Mỗi ngày có 2/3/≥4 môn phạt 1/1,5/2; thêm 1 nếu
                    học đủ Thứ Hai–Thứ Bảy. Kết quả giới hạn 0–10.
                  </p>
                  <p>
                    Điểm tổng kết = 10 − mức phạt theo số chỉ số đỏ. Với
                    0/1/2/3/4/5/6 chỉ số đỏ, phạt lần lượt 0/0,5/1,5/3/3,5/4/5.
                    Nếu thiếu bất kỳ chỉ số bắt buộc nào, chưa chấm tổng kết.
                  </p>
                  <div className="comparison-explanation-plans">
                    {metrics.map((m, index) => (
                      <ScoreExplanation
                        key={m.plan.id}
                        metric={m}
                        index={index}
                      />
                    ))}
                  </div>
                </details>
                <h3>Thời khóa biểu toàn học kỳ</h3>
                <p className="field-help">
                  Hai lịch dưới đây giữ toàn bộ buổi và tuần nguồn; chỉ các chỉ
                  số bên trên giới hạn trong tuần đánh giá. Khoảng A:{' '}
                  {metrics[0]!.period}; B: {metrics[1]!.period}.
                </p>
                <div className="segmented comparison-mobile-toggle">
                  {['A', 'B'].map((s, i) => (
                    <button
                      className={mobile === i ? 'selected' : ''}
                      aria-pressed={mobile === i}
                      key={s}
                      onClick={() => setMobile(i)}
                    >
                      Thời khóa biểu {s}
                    </button>
                  ))}
                </div>
                <div className="comparison-timetables">
                  {metrics.map((m, i) => {
                    const different = m.sections
                      .filter(
                        (s) =>
                          !metrics[1 - i]!.sections.some(
                            (other) =>
                              JSON.stringify(other) === JSON.stringify(s),
                          ),
                      )
                      .map((s) => s.code);
                    return (
                      <section key={m.plan.id} data-hidden={mobile !== i}>
                        <h3>
                          Phương án {i ? 'B' : 'A'} ·{' '}
                          {m.plan.title ?? m.plan.name}
                        </h3>
                        <p className="field-help">
                          Lớp khác phương án còn lại:{' '}
                          {different.join(', ') || 'Không có'}
                        </p>
                        <SemesterTimetable
                          includeSunday
                          differentCodes={different}
                          sections={m.sections}
                          events={m.occurrences.map((o) => ({
                            ...o,
                            title:
                              m.sections.find((s) => s.code === o.code)?.name ??
                              o.code,
                            category: 'class',
                            seriesId: o.code,
                          }))}
                          conflictIds={m.conflicts.flatMap((c) => [
                            c.first,
                            c.second,
                          ])}
                        />
                      </section>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
