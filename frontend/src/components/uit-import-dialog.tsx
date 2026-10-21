'use client';
import { useEffect, useRef, useState } from 'react';
import { parseLocalTimetable } from '@/lib/uit-import-task';
import type { ImportTimings, LocalTimetableImport } from '@/lib/uit-import';
import { Modal } from './ui';

export function UitImportDialog({
  onClose,
  onParsed,
}: {
  onClose: () => void;
  onParsed: (value: LocalTimetableImport, timings: ImportTimings) => void;
}) {
  const current = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [parsed, setParsed] = useState<{
    value: LocalTimetableImport;
    timings: ImportTimings;
  } | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  async function select(file: File | undefined) {
    current.current?.abort();
    setParsed(null);
    setError('');
    if (!file) {
      setPending(false);
      return;
    }
    const controller = new AbortController();
    current.current = controller;
    setPending(true);
    try {
      const { result, timings } = await parseLocalTimetable(
        file,
        controller.signal,
      );
      if (current.current !== controller) return;
      setParsed({
        value: {
          id: `local:${crypto.randomUUID()}`,
          fileName: file.name,
          sections: result.sections,
          selectedCodes: [],
          localSource: result.sheets,
        },
        timings,
      });
    } catch (issue) {
      if (current.current === controller)
        setError(
          issue instanceof Error ? issue.message : 'Không đọc được tệp Excel.',
        );
    } finally {
      if (current.current === controller) setPending(false);
    }
  }
  useEffect(() => {
    if (parsed && acknowledged) onParsed(parsed.value, parsed.timings);
  }, [parsed, acknowledged, onParsed]);
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Nhập thời khóa biểu UIT"
      description="Đọc tệp trên thiết bị. Danh mục chỉ được gửi lên máy chủ khi bạn lưu phương án; chưa thêm lớp vào lịch cá nhân."
    >
      <div className="form-stack">
        <label>
          Tệp thời khóa biểu UIT (.xlsx, tối đa 2 MB)
          <input
            type="file"
            accept=".xlsx"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void select(file);
            }}
          />
        </label>
        <details>
          <summary>Giờ học và quy ước nhập</summary>
          <p>
            Mỗi tiết 45 phút. Tiết 1–11: 07:30 · 08:15 · 09:00 · 09:55 · 10:40 ·
            13:00 · 13:45 · 14:30 · 15:25 · 16:10 · 16:55. CACHTUAN=2 là cách
            tuần từ tuần chứa NBD. Ký hiệu 0 là tiết 10. HT1 có lịch cố định;
            HT2 do giảng viên sắp xếp. Tiết 12–14 cần kiểm tra.
          </p>
        </details>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
          />
          Tôi đã xem quy ước giờ học và hình thức thực hành.
        </label>
        {pending && (
          <>
            <p role="status">Đang đọc thời khóa biểu…</p>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                current.current?.abort();
                current.current = null;
                setPending(false);
                setError('Đã hủy đọc tệp.');
              }}
            >
              Hủy đọc tệp
            </button>
          </>
        )}
        {parsed && (
          <p role="status">
            Đã đọc{' '}
            {new Set(parsed.value.sections.map((s) => s.courseCode)).size} môn ·{' '}
            {parsed.value.sections.length} lớp ·{' '}
            {
              parsed.value.sections.filter(
                (s) => s.issues.length || s.pairingIssues?.length,
              ).length
            }{' '}
            lớp có cảnh báo. Xác nhận quy ước để tiếp tục.
          </p>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
