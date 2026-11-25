'use client';
import { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/ui';
import { useApp } from '../../shell/app-shell/app-provider';
import {
  IcsRepository,
  previewIcs,
  type ImportRow,
} from '@/local-db/repositories/ics.repository.ts';
import { TimetableRepository } from '@/local-db/repositories/timetable.repository.ts';
import type { LocalEvent, LocalTimetableImport } from '@/local-db/types';
import { kindLabels, type EventKind } from '@/domain/calendar/calendar-model';
import type { IcsCandidate } from '@/domain/calendar/ics-calendar';
import { LocalDatabase } from '@/local-db/database';

export function IcsImportDialog({ onClose }: { onClose: () => void }) {
  const { user, reload } = useApp();
  const [sources, setSources] = useState<LocalTimetableImport[]>([]);
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [sourceId, setSourceId] = useState('');
  const [source, setSource] = useState<LocalTimetableImport | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState('');
  const [remove, setRemove] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  async function load() {
    const [s, e] = await Promise.all([
      IcsRepository.sources(),
      TimetableRepository.getAllRawEvents(),
    ]);
    setSources(s);
    setEvents(e);
    setReady(true);
  }
  useEffect(() => {
    let active = true;
    void Promise.all([
      IcsRepository.sources(),
      TimetableRepository.getAllRawEvents(),
    ])
      .then(([s, e]) => {
        if (active) {
          setSources(s);
          setEvents(e);
          setReady(true);
        }
      })
      .catch((e: unknown) => {
        if (active)
          setError(e instanceof Error ? e.message : 'Không tải được dữ liệu.');
      });
    return () => {
      active = false;
      workerRef.current?.terminate();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
  async function selectFile(file: File) {
    setError('');
    setRows([]);
    setResult('');
    setWorking(true);
    try {
      if (!/\.ics$/i.test(file.name) || file.size > 1024 * 1024 || !file.size)
        throw new Error('Chọn tệp .ics không rỗng, tối đa 1 MB.');
      const latestEvents = await TimetableRepository.getAllRawEvents();
      setEvents(latestEvents);
      const old =
        sources.find((s) => s.id === sourceId) ??
        sources.find((s) => s.fileName === file.name);
      const next: LocalTimetableImport = {
        id: old?.id ?? crypto.randomUUID(),
        kind: 'ics',
        fileName: file.name,
        importedAt: new Date().toISOString(),
        sections: [],
        warnings: [],
      };
      const raw = await file.text();
      const catalog = (
        await LocalDatabase.getAll<LocalTimetableImport>('timetable_imports')
      )
        .filter((s) => s.kind !== 'ics')
        .flatMap((s) => s.sections);
      const candidates = await new Promise<IcsCandidate[]>(
        (resolve, reject) => {
          const worker = new Worker(
            new URL('../../workers/ics.worker.ts', import.meta.url),
          );
          workerRef.current = worker;
          const finish = () => {
            worker.terminate();
            workerRef.current = null;
            if (timerRef.current) clearTimeout(timerRef.current);
          };
          timerRef.current = setTimeout(() => {
            finish();
            reject(new Error('Xử lý quá 10 giây. Hãy dùng tệp lịch nhỏ hơn.'));
          }, 10000);
          worker.onmessage = (
            message: MessageEvent<{
              candidates?: IcsCandidate[];
              error?: string;
            }>,
          ) => {
            finish();
            if (message.data.candidates) resolve(message.data.candidates);
            else reject(new Error(message.data.error));
          };
          worker.onerror = () => {
            finish();
            reject(
              new Error(
                'Không tải được bộ đọc ICS. Khi ngoại tuyến, hãy mở trình nhập một lần khi có mạng.',
              ),
            );
          };
          worker.postMessage({
            raw,
            sourceId: next.id,
            zone: user?.timezone ?? 'Asia/Ho_Chi_Minh',
            catalog,
          });
        },
      );
      const portal = candidates.some((c) => c.event.portalClass);
      if (portal && !old) {
        const matchingSources = [
          ...new Set(
            candidates.flatMap((c) =>
              latestEvents
                .filter(
                  (e) =>
                    e.ics?.uid === c.event.ics?.uid &&
                    /@portal\.uit\.edu\.vn$/i.test(e.ics?.uid ?? ''),
                )
                .map((e) => e.ics!.sourceId),
            ),
          ),
        ];
        if (matchingSources.length === 1) next.id = matchingSources[0]!;
      }
      for (const candidate of candidates) {
        if (portal && candidate.event.ics) {
          candidate.event.ics.sourceId = next.id;
          candidate.event.id =
            latestEvents.find(
              (e) =>
                e.ics?.sourceId === next.id &&
                e.ics.uid === candidate.event.ics?.uid,
            )?.id ?? `ics:${next.id}:${candidate.event.ics.uid}`;
        }
        const oldEvent = latestEvents.find((e) => e.id === candidate.event.id);
        if (oldEvent?.kind && !candidate.event.portalClass) {
          candidate.event.kind = oldEvent.kind;
          candidate.event.category =
            oldEvent.kind === 'teaching' ? 'class' : 'personal';
        }
      }
      const preview = previewIcs(candidates, latestEvents);
      next.warnings = preview.flatMap((c) =>
        c.warnings.map((w) => `${c.event.title}: ${w}`),
      );
      if (portal) {
        for (const row of preview) {
          if (!row.event.portalClass) {
            row.action = 'skip';
            next.warnings.push(
              `${row.event.title}: Không nhận diện được lớp Portal UIT; đã giữ nguyên và bỏ qua mục này.`,
            );
          }
        }
        const counts = await IcsRepository.commit(next, preview);
        setSource(next);
        setResult(
          `Đã lưu: thêm ${counts.added}, cập nhật ${counts.updated}, bỏ qua ${counts.skipped}. ${next.warnings.length} cảnh báo.`,
        );
        await load();
        await reload();
        return;
      }
      setSource(next);
      setRows(preview);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không đọc được lịch.');
    } finally {
      setWorking(false);
    }
  }
  const totals = {
    add: rows.filter((r) => r.action !== 'skip' && !r.previous).length,
    update: rows.filter((r) => r.action !== 'skip' && r.previous).length,
    skip: rows.filter((r) => r.action === 'skip').length,
  };
  return (
    <Modal
      open
      title="Nhập lịch ICS"
      description="Chọn tệp xuất từ Portal UIT. Đọc và lưu hoàn toàn trên thiết bị; không cần tài khoản Portal."
      pending={working}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <div className="form-stack">
        <label>
          Nguồn cần cập nhật
          <select
            disabled={working}
            value={sourceId}
            onChange={(e) => {
              setSourceId(e.target.value);
              setRows([]);
              setSource(null);
            }}
          >
            <option value="">Tự nhận diện theo tên tệp / nguồn mới</option>
            {sources.map((s) => (
              <option value={s.id} key={s.id}>
                {s.fileName}
              </option>
            ))}
          </select>
        </label>
        {working && <p role="status">Đang đọc, kiểm tra và lưu lịch…</p>}
        <label>
          Chọn tệp .ics
          <input
            type="file"
            accept=".ics,text/calendar"
            disabled={working || !ready}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void selectFile(file);
              e.target.value = '';
            }}
          />
        </label>
        {!!rows.length && (
          <>
            <h3>Xem trước và phân loại · {rows.length} chuỗi / sự kiện</h3>
            <p className="field-help">
              Không có thay đổi nào được lưu trước khi xác nhận. Liên kết chỉ ẩn
              các buổi trùng đúng ngày và giờ; bản ghi đăng ký vẫn giữ nguyên.
              Các sự kiện không còn trong tệp vẫn được giữ, trừ khi tệp ghi rõ
              hủy.
            </p>
            <div className="ics-preview">
              {rows.map((r, i) => (
                <section key={r.event.id} className="ics-preview-row">
                  <strong>{r.event.title}</strong>
                  <span>
                    {r.event.date} · {r.event.start}–{r.event.end} ·{' '}
                    {r.event.location}
                  </span>
                  <span>
                    {r.status}
                    {r.previous?.ics?.userModified
                      ? ' · Có chỉnh sửa cá nhân, mặc định giữ lại'
                      : ''}
                    {(r.event.ics?.revision ?? 0) <
                    (r.previous?.ics?.revision ?? 0)
                      ? ' · Phiên bản cũ, không thể ghi đè'
                      : ''}
                  </span>
                  {r.warnings.map((w) => (
                    <p className="form-error" key={w}>
                      {w}
                    </p>
                  ))}
                  <label>
                    Phân loại
                    <select
                      value={r.event.kind ?? ''}
                      disabled={!!r.warnings.length}
                      onChange={(e) =>
                        setRows((all) =>
                          all.map((row, index) =>
                            index === i
                              ? {
                                  ...row,
                                  event: {
                                    ...row.event,
                                    kind: e.target.value as EventKind,
                                    category:
                                      e.target.value === 'teaching'
                                        ? 'class'
                                        : 'personal',
                                  },
                                }
                              : row,
                          ),
                        )
                      }
                    >
                      <option value="">Cần bạn phân loại</option>
                      {Object.entries(kindLabels).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!!r.matches.length && (
                    <p className="field-help">
                      Nguồn có thể trùng:{' '}
                      {r.matches
                        .map(
                          (m) =>
                            `${m.title} (${m.importedClass ? 'lớp đăng ký' : m.ics ? 'ICS khác' : 'cá nhân'})`,
                        )
                        .join('; ')}
                    </p>
                  )}
                  <label>
                    Thao tác
                    <select
                      value={r.action}
                      disabled={!!r.warnings.length}
                      onChange={(e) =>
                        setRows((all) =>
                          all.map((row, index) =>
                            index === i
                              ? {
                                  ...row,
                                  action: e.target.value as ImportRow['action'],
                                }
                              : row,
                          ),
                        )
                      }
                    >
                      <option value="skip">Bỏ qua / giữ nguyên</option>
                      <option value="save">
                        {r.previous
                          ? 'Cập nhật, giữ chỉnh sửa từng buổi'
                          : 'Thêm riêng'}
                      </option>
                      {r.matches.some((m) => m.category === 'class') &&
                        r.event.kind === 'teaching' && (
                          <option value="link">
                            Lưu và liên kết với lớp trùng giờ
                          </option>
                        )}
                    </select>
                  </label>
                </section>
              ))}
            </div>
            <p>
              Thêm: {totals.add} · Cập nhật: {totals.update} · Bỏ qua:{' '}
              {totals.skip}
            </p>
            <button
              className="button primary"
              disabled={
                working ||
                rows.some(
                  (r) =>
                    r.action !== 'skip' &&
                    (!r.event.kind || !!r.warnings.length),
                )
              }
              onClick={async () => {
                if (!source) return;
                setWorking(true);
                setError('');
                try {
                  const counts = await IcsRepository.commit(source, rows);
                  setResult(
                    `Đã lưu: thêm ${counts.added}, cập nhật ${counts.updated}, bỏ qua ${counts.skipped}. ${source.warnings?.length ?? 0} cảnh báo.`,
                  );
                  setRows([]);
                  await load();
                  await reload();
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : 'Nhập lịch thất bại.',
                  );
                } finally {
                  setWorking(false);
                }
              }}
            >
              Xác nhận nhập lịch
            </button>
          </>
        )}
        {result && (
          <p className="info-callout" role="status">
            {result}
          </p>
        )}
        {!!result && !!source?.warnings?.length && (
          <ul>
            {source.warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <details>
          <summary>Lịch đã nhập ({sources.length})</summary>
          {sources.map((s) => {
            const linked = events.filter((e) => e.ics?.sourceId === s.id);
            return (
              <section className="ics-preview-row" key={s.id}>
                <strong>{s.fileName}</strong>
                <span>
                  {new Date(s.importedAt).toLocaleString('vi-VN', {
                    timeZone: user?.timezone ?? 'Asia/Ho_Chi_Minh',
                  })}{' '}
                  · {linked.length} chuỗi / sự kiện
                </span>
                {s.warnings?.map((w) => (
                  <p key={w} className="field-help">
                    {w}
                  </p>
                ))}
                <button
                  className="button secondary"
                  disabled={working}
                  onClick={() => {
                    setSourceId(s.id);
                    setRows([]);
                  }}
                >
                  Chọn nguồn để nhập tệp cập nhật
                </button>
                <button
                  className="button danger-text"
                  disabled={working}
                  onClick={() => setRemove(s.id)}
                >
                  Gỡ nguồn này
                </button>
                {remove === s.id && (
                  <div className="warning-callout">
                    <p>
                      Gỡ {linked.length} chuỗi / sự kiện ICS, gồm{' '}
                      {linked.filter((e) => e.ics?.userModified).length} bản có
                      chỉnh sửa cá nhân và{' '}
                      {
                        linked.filter((e) => e.ics?.linkedEventIds?.length)
                          .length
                      }{' '}
                      bản liên kết. Các lớp đăng ký và sự kiện nguồn khác vẫn
                      giữ nguyên.
                    </p>
                    <button
                      className="button danger-text"
                      disabled={working}
                      onClick={async () => {
                        setWorking(true);
                        setError('');
                        try {
                          await IcsRepository.removeSource(s.id);
                          setRemove(null);
                          await load();
                          await reload();
                        } catch (e) {
                          setError(
                            e instanceof Error ? e.message : 'Không thể gỡ.',
                          );
                        } finally {
                          setWorking(false);
                        }
                      }}
                    >
                      Xác nhận gỡ nguồn và lịch liên quan
                    </button>
                    <button
                      className="button secondary"
                      onClick={() => setRemove(null)}
                    >
                      Giữ lại
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </details>
      </div>
    </Modal>
  );
}
