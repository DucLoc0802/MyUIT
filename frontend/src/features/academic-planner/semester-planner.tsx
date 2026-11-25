'use client';
import { LegacyResultReview } from '@/features/academic-planner/legacy-result-review';
import '@/features/academic-planner/semester-planner.css';
import {
  legacyAttemptId,
  type LegacyAcademicRecord,
} from '@/domain/academic/legacy-records.ts';
import { useSemesterPlanner } from '@/features/academic-planner/hooks/useSemesterPlanner';
import { newAttempt } from '@/features/academic-planner/model/semester-planner.model';
export function SemesterPlanner({
  legacyRecords,
}: {
  legacyRecords: LegacyAcademicRecord[];
}) {
  const workspace = useSemesterPlanner({ legacyRecords });
  const {
    dirty,
    pending,
    validation,
    save,
    plan,
    setLegacyOpen,
    error,
    setRetry,
    legacyOpen,
    editAttempt,
    currentSemester,
  } = workspace;
  return (
    <section className="semester-planner" aria-label="Kế hoạch học kỳ">
      <div className="panel-heading">
        <h2>Kế hoạch học kỳ</h2>
        <button
          className="button primary"
          disabled={!dirty || pending || !!validation}
          onClick={save}
        >
          {pending ? 'Đang lưu…' : 'Lưu kế hoạch'}
        </button>
      </div>
      {dirty && (
        <p className="field-help" role="status">
          Có thay đổi chưa lưu. Bấm Lưu kế hoạch trước khi chuyển trang.
        </p>
      )}
      {legacyRecords.length > 0 && (
        <div className="semester-legacy-notice">
          <p>
            {legacyRecords.length} bản ghi điểm cũ được giữ nguyên;{' '}
            {plan?.attempts.filter((a) =>
              legacyRecords.some((r) => a.id === legacyAttemptId(r.id)),
            ).length ?? 0}{' '}
            bản ghi đã có lần học đối chiếu trong kế hoạch đang xem.
          </p>
          <button className="text-link" onClick={() => setLegacyOpen(true)}>
            Đối chiếu điểm cũ vào học kỳ
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {validation && (
        <p role="alert" className="form-error">
          {validation}
        </p>
      )}
      {error && (
        <button
          className="button secondary"
          disabled={pending}
          onClick={() => {
            if (
              !dirty ||
              window.confirm('Tải lại sẽ bỏ thay đổi chưa lưu. Tiếp tục?')
            )
              setRetry((n) => n + 1);
          }}
        >
          Tải lại kế hoạch
        </button>
      )}
      <AcademicPlanContent {...workspace} />
      {legacyOpen && (
        <LegacyResultReview
          records={legacyRecords}
          attemptIds={plan?.attempts.map((a) => a.id) ?? []}
          onClose={() => setLegacyOpen(false)}
          onSelect={(record) => {
            const existing = plan?.attempts.find(
              (a) => a.id === legacyAttemptId(record.id),
            );
            editAttempt(
              existing ?? {
                ...newAttempt(currentSemester ?? 1),
                id: legacyAttemptId(record.id),
                courseCode: record.courseCode,
                courseName: record.courseName,
                credits: Number(record.credits),
              },
            );
            setLegacyOpen(false);
          }}
        />
      )}
      <AcademicCoursePicker {...workspace} />
      <AcademicAttemptEditor {...workspace} />
    </section>
  );
}

import { AcademicAttemptEditor } from './components/academic-attempt-editor';
import { AcademicCoursePicker } from './components/academic-course-picker';
import { AcademicPlanContent } from './components/academic-plan-content';
