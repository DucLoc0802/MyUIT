'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { BookOpen } from 'lucide-react';
import { PageHeading } from './ui';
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
      />
      <section
        className="panel academic-guide"
        aria-labelledby="academic-guide-title"
      >
        <h2 id="academic-guide-title">
          <BookOpen size={19} aria-hidden="true" />
          Hướng dẫn sử dụng
        </h2>
        <p>
          Thêm môn vào từng học kỳ bằng nút <strong>Thêm môn học</strong>. Tìm
          trong danh mục UIT hoặc nhập thủ công.
        </p>
        <p>
          Điểm thực tế là điểm của bạn, điểm dự kiến là điểm mà bạn đoán sẽ đạt
          được của môn đó trong học kỳ.
        </p>
        <p>
          Mục đích là phỏng đoán điểm trung bình tích lũy dựa vào điểm của các môn học
          trong các học kỳ tới để từ đó lên kế hoạch học tập kĩ càng nhằm đạt điểm cao
        </p>
        <p>
          Dữ liệu được lưu trên thiết bị này. Bấm <strong>Lưu kế hoạch</strong>{' '}
          sau khi chỉnh sửa và sao lưu định kỳ trước khi xóa dữ liệu trình
          duyệt.
        </p>
      </section>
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
