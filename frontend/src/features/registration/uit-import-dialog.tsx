'use client';
import { useEffect, useRef, useState } from 'react';
import { parseLocalTimetable } from '@/features/registration/uit-import-task';
import type { ImportTimings, LocalTimetableImport } from '@/domain/timetable/uit-import';
import { ImportsRepository } from '@/local-db/repositories/imports.repository.ts';
import { Modal } from '../../components/ui';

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
      const importId = crypto.randomUUID();
      const parsedData = {
        value: {
          id: importId,
          fileName: file.name,
          sections: result.sections,
          selectedCodes: [],
          localSource: result.sheets,
        },
        timings,
      };

      // Persist to local IndexedDB store immediately so the import survives page reloads!
      const saved = await ImportsRepository.saveImport({
        id: importId,
        fileName: file.name,
        importedAt: new Date().toISOString(),
        sections: result.sections,
        localSource: result.sheets,
        availableCodes: Array.from(new Set(result.sections.map((s) => s.code))),
      });
      if (current.current !== controller) return;
      parsedData.value.id = saved.id;

      setParsed(parsedData);
      onParsed(parsedData.value, parsedData.timings);
    } catch (issue) {
      if (current.current === controller)
        setError(
          issue instanceof Error ? issue.message : 'Không đọc được tệp Excel.',
        );
    } finally {
      if (current.current === controller) setPending(false);
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Nhập thời khóa biểu UIT"
      description="Đọc tệp trực tiếp trên thiết bị của bạn; chưa thêm lớp vào lịch cá nhân."
    >
      <div className="form-stack">
        <label style={{ cursor: 'pointer' }}>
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
          <div>
            <p role="status">
              Đã đọc{' '}
              {new Set(parsed.value.sections.map((s) => s.courseCode)).size} môn
              · {parsed.value.sections.length} lớp ·{' '}
              {
                parsed.value.sections.filter(
                  (s) => s.issues.length || s.pairingIssues?.length,
                ).length
              }{' '}
              lớp có cảnh báo.
            </p>
            <button
              type="button"
              className="button primary"
              style={{ marginTop: '8px' }}
              onClick={() => onParsed(parsed.value, parsed.timings)}
            >
              Áp dụng thời khóa biểu
            </button>
          </div>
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
