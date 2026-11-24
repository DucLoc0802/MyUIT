'use client';
import { useEffect, useRef, useState } from 'react';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import type { LocalEvent } from '@/local-db/types';
import { ActivityRepository } from '@/local-db/repositories/activity.repository.ts';
import { IcsRepository } from '@/local-db/repositories/ics.repository.ts';
import { TimetableRepository } from '@/local-db/repositories/timetable.repository.ts';
import { getAcademicCatalog } from '@/lib/manual-course-catalog';
import { AcademicRepository } from '@/local-db/repositories/academic.repository.ts';
import { eventKind, kindLabels, urgency } from '@/domain/calendar/calendar-model';
import { Modal, ValidatedForm } from '../../components/ui';
import { useApp } from '../../shell/app-shell/app-provider';
import { ClassroomMapLink } from '../campus/classroom-map-link';
import { useUpdateBlocker } from '../../shell/pwa/use-update-blocker';
import { shiftDate } from '@/domain/learning-goals/goals';

export function ActivityDialog({
  initial,
  existing,
  onClose,
}: {
  initial: CalendarEvent;
  existing: boolean;
  onClose: () => void;
}) {
  const { reload, notify, user } = useApp();
  const [event, setEvent] = useState<LocalEvent>({
    ...initial,
    kind: eventKind(initial),
    schemaVersion: 2,
    timezone: user?.timezone ?? 'Asia/Ho_Chi_Minh',
  });
  const [expected, setExpected] = useState<string | null>();
  const revisionLoaded = useRef('');
  const [loaded, setLoaded] = useState(!existing);
  const [courses, setCourses] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [originalDraft] = useState(() => JSON.stringify(event));
  useUpdateBlocker(working || JSON.stringify(event) !== originalDraft);
  const [conflicts, setConflicts] = useState<
    Awaited<ReturnType<typeof IcsRepository.conflictsFor>>
  >([]);
  const [confirmed, setConfirmed] = useState(false);
  const [remove, setRemove] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.all([
      getAcademicCatalog(),
      AcademicRepository.getAcademicPlan(),
    ])
      .then(([catalog, plan]) => {
        if (active)
          setCourses([
            ...new Set([
              ...catalog.map((c) => `${c.code} · ${c.name}`),
              ...plan.attempts.map((a) =>
                [a.courseCode, a.courseName].filter(Boolean).join(' · '),
              ),
            ]),
          ]);
      })
      .catch(() => {});
    const sourceKey = initial.seriesId ?? initial.id;
    if (existing && revisionLoaded.current !== sourceKey)
      void TimetableRepository.getEvent(initial.seriesId ?? initial.id)
        .then((raw) => {
          if (active) {
            if (raw) {
              revisionLoaded.current = sourceKey;
              setExpected(raw.updatedAt ?? null);
              setLoaded(true);
            } else
              setError('Sự kiện không còn tồn tại; hãy đóng và mở lại lịch.');
          }
        })
        .catch(() => {
          if (active)
            setError('Không đọc được sự kiện gốc. Hãy đóng và mở lại lịch.');
        });
    return () => {
      active = false;
    };
  }, [initial.id, initial.seriesId, existing]);
  function update(patch: Partial<LocalEvent>) {
    setEvent((e) => ({
      ...e,
      ...patch,
      ...(!existing && patch.date && e.weekdays?.length
        ? {
            weekdays: [
              ((new Date(`${patch.date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1,
            ],
          }
        : {}),
    }));
    setConfirmed(false);
    setConflicts([]);
  }
  async function save() {
    setWorking(true);
    setError('');
    try {
      const values = await IcsRepository.conflictsFor(event);
      if (values.length && !confirmed) {
        setConflicts(values);
        return;
      }
      await ActivityRepository.save(
        event.kind === 'deadline'
          ? { ...event, end: event.start, endDate: event.date }
          : event,
        expected,
      );
      notify('Đã lưu sự kiện trên thiết bị.');
      await reload();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu.');
    } finally {
      setWorking(false);
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      pending={working}
      title={
        existing
          ? 'Chi tiết và chỉnh sửa'
          : event.kind === 'teaching'
            ? 'Thêm buổi học'
            : 'Thêm hoạt động'
      }
      description={
        event.ics
          ? `${event.portalClass ? 'Lớp học · Portal UIT · ICS' : 'Nguồn ICS'} · UID: ${event.ics.uid}. Thay đổi chỉ áp dụng lần diễn ra này; nhập lại giữ chỉnh sửa cá nhân.`
          : event.weekdays?.length && existing
            ? 'Chỉnh giờ, tiêu đề và địa điểm cho lần này. Ghi chú và môn học áp dụng cả chuỗi. Giữ nguyên ngày của lịch lặp cũ.'
            : 'Dữ liệu cá nhân chỉ lưu trên thiết bị này.'
      }
    >
      <ValidatedForm
        className="form-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {event.portalClass && (
          <p className="info-callout">
            {event.portalClass.code} · {event.portalClass.name}
            <br />
            Giảng viên: {event.portalClass.lecturer || 'Chưa có thông tin'}
            <br />
            {event.portalClass.format || 'Chưa xác định LT/TH'}
            {event.portalClass.evidence === 'paired-recurrence'
              ? ' · Dựa trên cặp mã lớp và lịch cách tuần, chưa xác minh hình thức chính thức.'
              : ''}
            <br />
            {event.portalClass.periods.length
              ? `Tiết ${event.portalClass.periods[0]}–${event.portalClass.periods.at(-1)}`
              : 'Tiết chưa xác định; hiển thị theo giờ thực tế.'}
            {event.portalClass.interval > 1
              ? ` · Cách ${event.portalClass.interval} tuần`
              : ''}
          </p>
        )}
        {existing && event.kind === 'teaching' && (
          <ClassroomMapLink room={initial.location} />
        )}
        {event.kind !== 'teaching' && (
          <label>
            Loại hoạt động
            <select
              value={event.kind}
              disabled={!!event.ics || (existing && !!event.weekdays?.length)}
              onChange={(e) =>
                update({ kind: e.target.value as LocalEvent['kind'] })
              }
            >
              {(['exam', 'deadline', 'personal'] as const).map((k) => (
                <option key={k} value={k}>
                  {kindLabels[k]}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Tiêu đề
          <input
            required
            maxLength={300}
            value={event.title}
            onChange={(e) => update({ title: e.target.value })}
          />
        </label>
        <label>
          Môn học (không bắt buộc)
          <input
            list="activity-course-options"
            value={event.course ?? ''}
            onChange={(e) => update({ course: e.target.value })}
          />
          <datalist id="activity-course-options">
            {courses.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        {event.kind === 'exam' && (
          <label>
            Hình thức thi
            <select
              value={event.examType ?? 'other'}
              onChange={(e) =>
                update({ examType: e.target.value as LocalEvent['examType'] })
              }
            >
              <option value="midterm">Giữa kỳ</option>
              <option value="final">Cuối kỳ</option>
              <option value="quiz">Kiểm tra</option>
              <option value="presentation">Báo cáo / bảo vệ</option>
              <option value="other">Khác</option>
            </select>
          </label>
        )}
        <label>
          {event.kind === 'deadline' ? 'Ngày đến hạn' : 'Ngày bắt đầu'}
          <input
            required
            disabled={existing && !!event.weekdays?.length}
            type="date"
            value={event.date}
            onChange={(e) =>
              update({ date: e.target.value, endDate: e.target.value })
            }
          />
        </label>
        <label>
          {event.kind === 'deadline' ? 'Giờ đến hạn' : 'Giờ bắt đầu'}
          <input
            required
            type="time"
            step="1"
            value={event.start}
            onChange={(e) => update({ start: e.target.value })}
          />
        </label>
        {event.kind !== 'deadline' && (
          <>
            <label>
              Ngày kết thúc
              <input
                required
                type="date"
                min={event.date}
                value={event.endDate ?? event.date}
                onChange={(e) => update({ endDate: e.target.value })}
              />
            </label>
            <label>
              Giờ kết thúc
              <input
                type="time"
                step="1"
                required={!event.endUnknown}
                disabled={event.endUnknown}
                value={event.end}
                onChange={(e) => update({ end: e.target.value })}
              />
            </label>
            {event.kind === 'exam' && (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={!!event.endUnknown}
                  onChange={(e) =>
                    update({ endUnknown: e.target.checked, end: event.start })
                  }
                />
                Chưa biết giờ kết thúc · chưa kiểm tra đủ xung đột
              </label>
            )}
          </>
        )}
        {event.kind === 'deadline' && (
          <>
            <label>
              Ưu tiên
              <select
                value={event.priority ?? 'normal'}
                onChange={(e) =>
                  update({ priority: e.target.value as LocalEvent['priority'] })
                }
              >
                <option value="low">Thấp</option>
                <option value="normal">Bình thường</option>
                <option value="high">Cao</option>
              </select>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={!!event.completedAt}
                onChange={(e) =>
                  update({
                    completedAt: e.target.checked
                      ? new Date().toISOString()
                      : null,
                  })
                }
              />
              Đã hoàn thành
            </label>
            <p>{urgency(event)}</p>
          </>
        )}
        <label>
          Địa điểm
          <input
            value={event.location}
            onChange={(e) => update({ location: e.target.value })}
          />
        </label>
        <label>
          Ghi chú
          <textarea
            value={event.description ?? ''}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>
        {event.kind === 'personal' && !existing && !event.ics && (
          <>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={!!event.weekdays?.length}
                onChange={(e) =>
                  update({
                    weekdays: e.target.checked
                      ? [
                          ((new Date(`${event.date}T12:00:00Z`).getUTCDay() +
                            6) %
                            7) +
                            1,
                        ]
                      : [],
                    recurrenceEnd: e.target.checked
                      ? shiftDate(event.date, 28)
                      : null,
                  })
                }
              />
              Lặp hằng tuần vào ngày đã chọn
            </label>
            {!!event.weekdays?.length && (
              <label>
                Lặp đến ngày
                <input
                  type="date"
                  required
                  min={event.date}
                  value={event.recurrenceEnd ?? ''}
                  onChange={(e) => update({ recurrenceEnd: e.target.value })}
                />
              </label>
            )}
          </>
        )}
        {!!conflicts.length && (
          <div className="warning-callout" role="alert">
            <p>
              {event.title}: {event.start}–{event.end} trùng giờ với:
            </p>
            {conflicts.map((c) => (
              <p key={c.id}>
                {c.title} · {c.date} · {c.start}–{c.end}
              </p>
            ))}
            <label>
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              Tôi vẫn muốn lưu cả hai sự kiện
            </label>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            className="button primary"
            disabled={working || !loaded || (!!conflicts.length && !confirmed)}
          >
            Lưu sự kiện
          </button>
          {existing && (
            <button
              type="button"
              className="button danger-text"
              disabled={working}
              onClick={() => setRemove(true)}
            >
              Xóa sự kiện
            </button>
          )}
        </div>
        {remove && (
          <div className="warning-callout">
            <p>
              {event.ics
                ? 'Chỉ ẩn lần diễn ra này; giữ nguồn và các buổi khác.'
                : event.weekdays?.length
                  ? 'Chỉ hủy lần diễn ra này; giữ các buổi khác trong chuỗi.'
                  : 'Xóa sự kiện này?'}
            </p>
            <button
              type="button"
              className="button danger-text"
              disabled={working}
              onClick={async () => {
                setWorking(true);
                try {
                  await ActivityRepository.remove(event, expected);
                  await reload();
                  onClose();
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Không thể xóa.');
                } finally {
                  setWorking(false);
                }
              }}
            >
              Xác nhận xóa
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => setRemove(false)}
            >
              Giữ lại
            </button>
          </div>
        )}
      </ValidatedForm>
    </Modal>
  );
}
