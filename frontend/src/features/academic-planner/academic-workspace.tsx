'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { GuideTrigger } from '../../components/ui/guides/guide-trigger';
import { PageHeading } from '../../components/ui';
import { SemesterPlanner } from './semester-planner';
import type { LegacyAcademicRecord } from './legacy-result-review';

export function AcademicWorkspace() {
  const [records, setRecords] = useState<LegacyAcademicRecord[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api<LegacyAcademicRecord[]>('/academic/records')
      .then((rows) => {
        if (active) {
          setRecords(rows);
          setError('');
        }
      })
      .catch((issue: unknown) => {
        if (active)
          setError(
            issue instanceof Error
              ? issue.message
              : 'Không thể tải lịch sử kết quả.',
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  return (
    <div className="academic-workspace">
      <PageHeading
        eyebrow="KẾ HOẠCH HỌC KỲ CỦA BẠN"
        title="Kế hoạch học tập"
        description="Sắp xếp môn học, cập nhật kết quả và dự kiến điểm trung bình tích lũy."
        action={<GuideTrigger guide="academic" />}
      />
      {error && (
        <div className="warning-callout" role="alert">
          <p>
            {error} Chưa thể kiểm tra các bản ghi điểm cũ; dữ liệu đã lưu không
            bị thay đổi.
          </p>
          <button
            className="button secondary"
            onClick={() => setRetry((v) => v + 1)}
          >
            Tải lại lịch sử kết quả
          </button>
        </div>
      )}
      {loading && (
        <p className="field-help" role="status">
          Đang kiểm tra lịch sử kết quả…
        </p>
      )}
      <SemesterPlanner legacyRecords={records} />
    </div>
  );
}
