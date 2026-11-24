'use client';
import { teachingPlans } from '@/lib/teaching-plans';
import {
  assignTeachingSlot,
  chooseTeachingOption,
  resolveTeaching,
} from '../../domain/academic/teaching-plan.rules.ts';
import type { SemesterPlan } from '../../domain/academic/semester-plan.rules.ts';
export function TeachingSemester({
  plan,
  term,
  pending,
  onChange,
  onPicker,
  onError,
}: {
  plan: SemesterPlan;
  term: number;
  pending: boolean;
  onChange: (plan: SemesterPlan) => void;
  onPicker: (query: string) => void;
  onError: (message: string) => void;
}) {
  if (!plan.teaching) return null;
  let resolved;
  try {
    resolved = resolveTeaching(
      teachingPlans,
      plan.teaching.programId,
      plan.teaching.specializationId,
    );
  } catch {
    return null;
  }
  const source = resolved.semesters.find((s) => s.number === term);
  if (!source) return null;
  const rows = plan.attempts.filter((a) => a.semester === term);
  const pendingCredits = source.entries
    .filter(
      (e) =>
        !e.autoGenerate &&
        !plan.teaching?.choices[e.id]?.some((id) =>
          plan.attempts.some((a) => a.id === id),
        ),
    )
    .reduce((sum, e) => sum + (e.credits ?? 0), 0);
  return (
    <div className="form-stack teaching-semester">
      <p className="field-help">
        Tổng nguồn: {source.statedTotalCredits ?? 'Chưa rõ'} TC · Đã lên kế
        hoạch:{' '}
        {rows
          .filter((a) => a.kind === 'numeric')
          .reduce((sum, a) => sum + a.credits, 0)}{' '}
        TC · Chờ chọn (phần biết TC): {pendingCredits} TC · Có điểm tính ĐTBHK:{' '}
        {rows
          .filter((a) => a.kind === 'numeric' && a.actual !== null)
          .reduce((sum, a) => sum + a.credits, 0)}{' '}
        TC · Tính riêng: {rows.filter((a) => a.teachingOrigin?.special).length}{' '}
        môn
      </p>
      {source.reviewIssueIds.length > 0 && (
        <details className="warning-callout">
          <summary>Cần đối chiếu: {source.reviewIssueIds.join(', ')}</summary>
          {teachingPlans.issues
            .filter((i) => source.reviewIssueIds.includes(i.id))
            .map((i) => (
              <p key={i.id}>
                {i.id}: {i.description}
              </p>
            ))}
        </details>
      )}
      {source.entries
        .filter((e) => !e.autoGenerate)
        .map((entry) => {
          const chosen = plan.teaching?.choices[entry.id]?.some((id) =>
            plan.attempts.some((a) => a.id === id),
          );
          const isAdded =
            entry.code &&
            rows.some((a) => (a.catalogCode ?? a.courseCode) === entry.code);
          return (
            <div key={entry.id}>
              <small>
                {entry.label} · {entry.credits ?? 'Chưa rõ'} TC ·{' '}
                {chosen || isAdded ? 'Đã chọn' : 'Chờ lựa chọn / đối chiếu'}
              </small>
              {entry.options.length > 0 && !chosen && (
                <select
                  aria-label={`Lựa chọn ${entry.id}`}
                  value=""
                  disabled={pending}
                  onChange={(event) => {
                    try {
                      onChange(
                        chooseTeachingOption(
                          teachingPlans,
                          plan,
                          entry.id,
                          event.target.value,
                        ),
                      );
                      onError('');
                    } catch (issue) {
                      onError(
                        issue instanceof Error
                          ? issue.message
                          : 'Không thể chọn.',
                      );
                    }
                  }}
                >
                  <option value="" disabled>
                    Chọn một phương án
                  </option>
                  {entry.options.map((o) => (
                    <option key={o.id} value={o.id} disabled={!o.complete}>
                      {o.label}
                      {!o.complete ? ' · Cần đối chiếu nguồn' : ''}
                    </option>
                  ))}
                </select>
              )}
              {!entry.options.length && !isAdded && (
                <button
                  className="text-link"
                  disabled={pending}
                  onClick={() => onPicker(entry.code ?? '')}
                >
                  Chọn môn trong ngành / nhập thủ công
                </button>
              )}
              {entry.type === 'elective_slot' && (
                <label className="field-help">
                  Gắn môn đã thêm (tự đối chiếu điều kiện)
                  <select
                    disabled={pending}
                    value={
                      plan.teaching?.choices[entry.id]?.find((id) =>
                        rows.some((a) => a.id === id),
                      ) ?? ''
                    }
                    onChange={(event) => {
                      try {
                        onChange(
                          assignTeachingSlot(
                            teachingPlans,
                            plan,
                            entry.id,
                            event.target.value,
                          ),
                        );
                        onError('');
                      } catch (issue) {
                        onError(
                          issue instanceof Error
                            ? issue.message
                            : 'Không thể gắn môn.',
                        );
                      }
                    }}
                  >
                    <option value="">Chưa gắn môn</option>
                    {rows
                      .filter((a) => a.kind === 'numeric')
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.courseCode} · {a.courseName}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </div>
          );
        })}
    </div>
  );
}
