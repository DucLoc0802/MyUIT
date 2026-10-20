'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useApp } from './app-provider';
import { PageHeading } from './ui';
import { AcademicProfilePanel } from './academic-profile-panel';
import { SemesterPlanner } from './semester-planner';
import type { LegacyAcademicRecord } from './legacy-result-review';

export function AcademicWorkspace() {
  const { reload } = useApp();
  const [records, setRecords] = useState<LegacyAcademicRecord[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [profileVersion, setProfileVersion] = useState(0);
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
      {loading ? (
        <p role="status">Đang tải hồ sơ…</p>
      ) : (
        <AcademicProfilePanel
          recordCodes={records.map((r) => r.courseCode)}
          onProfileChange={() => {
            setProfileVersion((v) => v + 1);
            void reload();
          }}
        >
          {(currentSemester) => (
            <SemesterPlanner
              profileVersion={profileVersion}
              currentSemester={currentSemester}
              legacyRecords={records}
            />
          )}
        </AcademicProfilePanel>
      )}
    </div>
  );
}
