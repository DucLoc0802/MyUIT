'use client';
import { useRef, useState } from 'react';
import type { CalendarEvent } from '../../domain/calendar/calendar-event.types.ts';
import { ACADEMIC_PERIODS } from '@/domain/timetable/academic-periods';
import { periodTimes, weekDates, weekMonday } from '@/domain/timetable/weekly-events';
import { formatDate } from '@/domain/learning-goals/goals';
import { api } from '@/lib/api';
import { useApp } from '../../shell/app-shell/app-provider';
import { ValidatedForm } from '../../components/ui';
export function WeeklyEventEditor({
  draft,
  existing,
  events,
  onClose,
  onSaved,
  onBusyChange,
  onManage,
}: {
  draft: CalendarEvent;
  existing: boolean;
  events: CalendarEvent[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onBusyChange: (busy: boolean) => void;
  onManage: () => void;
}) {
  const { mode, saveEvent, deleteEvent, notify, busy } = useApp();
  const [title, setTitle] = useState(draft.title),
    [category, setCategory] = useState(draft.category),
    [description, setDescription] = useState(draft.description ?? '');
  const monday = weekMonday(draft.date);
  const [weekdays, setWeekdays] = useState<number[]>([
    ((new Date(`${draft.date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1,
  ]);
  const matchedFirst =
      ACADEMIC_PERIODS.find(
        (p) => p.start === draft.start,
      )?.number.toString() ?? '',
    matchedLast =
      ACADEMIC_PERIODS.find((p) => p.end === draft.end)?.number.toString() ??
      '';
  const [first, setFirst] = useState(
      existing && !(matchedFirst && matchedLast) ? '' : matchedFirst,
    ),
    [last, setLast] = useState(
      existing && !(matchedFirst && matchedLast)
        ? ''
        : matchedLast || matchedFirst,
    );
  const [error, setError] = useState(''),
    [pending, setPending] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const request = useRef({ signature: '', id: '' });
  const times = (() => {
    try {
      return first && last
        ? periodTimes(Number(first), Number(last))
        : first || last
          ? null
          : { start: draft.start, end: draft.end };
    } catch {
      return null;
    }
  })();
  const dates = existing ? [draft.date] : weekDates(monday, weekdays);
  const conflicts = times
    ? events.filter(
        (e) =>
          e.id !== draft.id &&
          e.seriesId !== draft.id &&
          dates.includes(e.date) &&
          e.start < times.end &&
          times.start < e.end,
      )
    : [];
  async function run(action: () => Promise<void>) {
    setPending(true);
    onBusyChange(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu sự kiện.');
    } finally {
      setPending(false);
      onBusyChange(false);
    }
  }
  return (
    <ValidatedForm
      className="form-stack weekly-event-form"
      onChangeCapture={() => setError('')}
      onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim()) {
          setError('Vui lòng nhập tên sự kiện.');
          return;
        }
        if (!existing && !weekdays.length) {
          setError('Chọn ít nhất một ngày trong tuần này.');
          return;
        }
        if (
          !times ||
          times.end <= times.start ||
          (!existing && (!first || !last))
        ) {
          setError('Chọn tiết kết thúc bằng hoặc sau tiết bắt đầu.');
          return;
        }
        void run(async () => {
          if (existing) {
            const next = {
              ...draft,
              title: title.trim(),
              category,
              description,
              ...times,
            };
            if (await saveEvent(next)) await onSaved();
            return;
          }
          const payload = {
            weekStart: monday,
            weekdays: [...weekdays].sort((a, b) => a - b),
            title: title.trim(),
            category,
            description,
            startPeriod: Number(first),
            endPeriod: Number(last),
          };
          const signature = JSON.stringify(payload);
          if (request.current.signature !== signature)
            request.current = { signature, id: crypto.randomUUID() };
          if (mode === 'api')
            await api('/events/week', 'POST', {
              ...payload,
              requestId: request.current.id,
            });
          else
            for (const date of dates) {
              if (
                !(await saveEvent({
                  id: crypto.randomUUID(),
                  title: title.trim(),
                  category,
                  description,
                  date,
                  ...times,
                  location: '',
                  weekdays: [],
                  recurrenceEnd: null,
                }))
              )
                throw new Error('Không thể lưu sự kiện mẫu.');
            }
          notify(`Đã lưu sự kiện cho ${dates.length} ngày trong tuần này.`);
          await onSaved();
        });
      }}
    >
      <label>
        Tên sự kiện
        <input
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Phân loại
        <select
          value={category}
          disabled={!!draft.editOccurrence || draft.category === 'class'}
          onChange={(e) => setCategory(e.target.value as CalendarEvent['category'])}
        >
          <option value="personal">Cá nhân</option>
          <option value="study">Tự học</option>
          <option value="meeting">Cuộc hẹn</option>
          <option value="class">Lớp học nhập tay</option>
        </select>
      </label>
      {!existing ? (
        <fieldset>
          <legend>Áp dụng cho các ngày trong tuần này</legend>
          <p className="field-help">
            {formatDate(monday)} –{' '}
            {formatDate(weekDates(monday, [7])[0]!, { year: 'numeric' })} ·
            Không lặp sang tuần sau.
          </p>
          <div className="weekday-options">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((label, i) => (
              <label key={label}>
                <input
                  type="checkbox"
                  checked={weekdays.includes(i + 1)}
                  onChange={(e) =>
                    setWeekdays((days) =>
                      e.target.checked
                        ? [...days, i + 1]
                        : days.filter((day) => day !== i + 1),
                    )
                  }
                />
                {label}
                <small>{Number(weekDates(monday, [i + 1])[0]!.slice(8))}</small>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="field-help">
          {formatDate(draft.date, { year: 'numeric' })} ·{' '}
          {draft.weekdays?.length
            ? 'Lịch lặp cũ được giữ nguyên; thao tác này không đổi quy tắc lặp.'
            : 'Chỉ chỉnh sự kiện ngày này.'}
        </p>
      )}
      <div className="form-row">
        {(
          [
            { label: 'Từ tiết', value: first, set: setFirst, key: 'start' },
            { label: 'Đến tiết', value: last, set: setLast, key: 'end' },
          ] as const
        ).map((field) => (
          <label key={field.key}>
            {field.label}
            <select
              required={!existing}
              value={field.value}
              onChange={(e) => {
                field.set(e.target.value);
                if (
                  !existing &&
                  field.key === 'start' &&
                  (!last || Number(last) < Number(e.target.value))
                )
                  setLast(e.target.value);
              }}
            >
              <option value="">
                {existing
                  ? `Giữ giờ đã lưu (${field.key === 'start' ? draft.start : draft.end})`
                  : 'Chọn tiết'}
              </option>
              {ACADEMIC_PERIODS.map((p) => (
                <option key={p.number} value={p.number}>
                  Tiết {p.number} · {field.key === 'start' ? p.start : p.end}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {existing && (!first || !last) && (
        <p className="field-help">
          Giờ cũ {draft.start}–{draft.end} được giữ khi chưa chọn một khoảng
          tiết mới. Địa điểm và các buổi đã điều chỉnh không bị thay thế.
        </p>
      )}
      {!existing && first && last && times && (
        <p className="field-help">
          Tiết {first}
          {first !== last ? `–${last}` : ''} · {times.start}–{times.end}
          {Number(first) <= 5 && Number(last) >= 6
            ? ' · Khoảng đã chọn gồm cả giờ nghỉ trưa.'
            : ''}
        </p>
      )}
      <label>
        Mô tả (không bắt buộc)
        <textarea
          rows={2}
          maxLength={2000}
          value={description}
          disabled={!!draft.editOccurrence}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      {conflicts.length > 0 && (
        <p className="warning-callout">
          Trùng giờ với {conflicts.map((e) => e.title).join(', ')}. Bạn vẫn có
          thể lưu sự kiện cá nhân.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {confirmDelete ? (
        <div className="form-stack">
          <p>
            Thao tác này{' '}
            {draft.editOccurrence
              ? 'hủy riêng lần diễn ra này'
              : draft.weekdays?.length
                ? 'xóa cả chuỗi cũ và các điều chỉnh'
                : 'xóa sự kiện ngày này'}
            . Bạn muốn tiếp tục?
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="button secondary"
              disabled={pending || busy}
              onClick={() => setConfirmDelete(false)}
            >
              Hủy
            </button>
            <button
              type="button"
              className="button danger"
              disabled={pending || busy}
              onClick={() =>
                run(async () => {
                  if (await deleteEvent(draft.id)) await onSaved();
                })
              }
            >
              Xác nhận xóa
            </button>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          {existing &&
            (draft.importedClass?.confirmation?.groups.length &&
            !draft.editOccurrence ? (
              <button
                type="button"
                className="button secondary"
                onClick={onManage}
              >
                Quản lý nhóm đã xác nhận
              </button>
            ) : (
              <button
                type="button"
                className="button danger-text"
                disabled={pending || busy}
                onClick={() => setConfirmDelete(true)}
              >
                {draft.editOccurrence
                  ? 'Hủy lần này'
                  : draft.weekdays?.length
                    ? 'Xóa cả chuỗi'
                    : 'Xóa'}
              </button>
            ))}
          <button
            type="button"
            className="button secondary"
            disabled={pending || busy}
            onClick={onClose}
          >
            Hủy
          </button>
          <button className="button primary" disabled={pending || busy}>
            {pending ? 'Đang lưu…' : 'Lưu sự kiện'}
          </button>
        </div>
      )}
    </ValidatedForm>
  );
}
