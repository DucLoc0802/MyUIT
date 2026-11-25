'use client';
import { useState } from 'react';
import type { LegacyAcademicRecord } from '../../domain/academic/legacy-records.ts';
import { legacyAttemptId } from '../../domain/academic/legacy-records.ts';
import { Modal } from '../../components/ui';
export { legacyAttemptId } from '../../domain/academic/legacy-records.ts';
export type { LegacyAcademicRecord } from '../../domain/academic/legacy-records.ts';




export function LegacyResultReview({
  records,
  attemptIds,
  onSelect,
  onClose,
}: {
  records: LegacyAcademicRecord[];
  attemptIds: string[];
  onSelect: (record: LegacyAcademicRecord) => void;
  onClose: () => void;
}) {
  const [id, setId] = useState(records[0]?.id ?? '');
  const record = records.find((r) => r.id === id);
  const linked = record && attemptIds.includes(legacyAttemptId(record.id));
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Đối chiếu điểm cũ vào học kỳ"
      description="Bản gốc được giữ nguyên và không tự góp GPA. Chọn học kỳ, kiểm tra tín chỉ và nhập điểm cuối môn theo thang 0–10 trước khi lưu kế hoạch."
    >
      <div className="form-stack">
        <label>
          Bản ghi cần đối chiếu
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {records.map((r, i) => (
              <option value={r.id} key={r.id}>
                {i + 1}. {r.courseCode} · {r.semester}
              </option>
            ))}
          </select>
        </label>
        {record && (
          <>
            <dl className="legacy-result-values">
              <div>
                <dt>Môn học gốc</dt>
                <dd>
                  {record.courseCode} · {record.courseName}
                </dd>
              </div>
              <div>
                <dt>Tín chỉ gốc</dt>
                <dd>{record.credits}</dd>
              </div>
              <div>
                <dt>Điểm thô gốc</dt>
                <dd>{record.grade ?? 'Chưa nhập'}</dd>
              </div>
              <div>
                <dt>Học kỳ gốc</dt>
                <dd>{record.semester}</dd>
              </div>
            </dl>
            <p className="field-help">
              Không tự quy đổi điểm thô hoặc đoán học kỳ. Mỗi bản ghi gốc chỉ có
              một lần học đối chiếu trong kế hoạch; các lần học lại vẫn được
              thêm riêng.
            </p>
            <button className="button primary" onClick={() => onSelect(record)}>
              {linked ? 'Mở lần học đã đối chiếu' : 'Chọn học kỳ và đối chiếu'}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
