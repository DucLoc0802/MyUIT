'use client';
import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { ActivityCalendar } from './activity-calendar';
import { ActivityDialog } from './activity-dialog';
import { IcsImportDialog } from './ics-import-dialog';
import { eventKind } from '@/lib/calendar-model';
import { inferPeriods } from '@/lib/academic-periods';
import './calendar-features.css';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock3,
  Info,
  Repeat2,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { useApp } from './app-provider';
import { type DemoEvent } from '@/demo/fixtures';
import { shiftDate, formatDate } from '@/lib/goals';
import { PageHeading, AddButton, Modal } from './ui';
import * as Popover from '@radix-ui/react-popover';
import { WeeklyEventEditor } from './weekly-event-editor';
import './calendar-workspace.css';
import Link from 'next/link';
import { api } from '@/lib/api';
import { PersonalTimetable } from './personal-timetable';
import { MonthCalendar } from './month-calendar';
import { periodLabel } from '@/lib/semester-timetable';
import { ConfirmationManagementDialog } from './confirmation-management-dialog';
import type { LifecycleTarget } from '@/lib/registration-lifecycle';
const categoryLabels = {
  personal: 'Cá nhân',
  study: 'Tự học',
  meeting: 'Cuộc hẹn',
  class: 'Lớp học nhập tay',
};
interface Series extends DemoEvent {
  exceptions: { date: string; cancelled: boolean }[];
}
export function CalendarView() {
  const {
    today,
    events,
    mode,
    loadEvents,
    eventsLoading,
    eventsError,
    eventsWarnings,
    eventConflicts,
    user,
    busy,
    reload,
    notify,
    cancelledEvents,
  } = useApp();
  const query = useSearchParams();
  const queryDate = query.get('date');
  const initialDate =
    queryDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(queryDate) &&
    Number.isFinite(Date.parse(queryDate))
      ? queryDate
      : today;
  const [date, setDate] = useState(initialDate);
  const [view, setView] = useState<'week' | 'day' | 'month'>(
    queryDate ? 'day' : 'week',
  );
  const [tab, setTab] = useState<'teaching' | 'activity'>(
    query.get('view') === 'activity' ? 'activity' : 'teaching',
  );
  const [icsOpen, setIcsOpen] = useState(false);
  const [activity, setActivity] = useState<{
    event: DemoEvent;
    existing: boolean;
  } | null>(null);
  const [requestedDismissed, setRequestedDismissed] = useState(false);
  const requestedEvent = !requestedDismissed
    ? events.find((e) => e.id === query.get('event'))
    : undefined;
  const activeActivity =
    activity ??
    (requestedEvent ? { event: requestedEvent, existing: true } : null);
  function addActivity(day = date) {
    setActivity({
      existing: false,
      event: {
        id: crypto.randomUUID(),
        title: '',
        date: day,
        start: '09:00',
        end: '10:00',
        location: '',
        category: 'personal',
        kind: 'personal',
      },
    });
  }
  function selectEvent(event: DemoEvent) {
    if (eventKind(event) !== 'teaching' || event.ics)
      setActivity({ event, existing: true });
    else setSelected(event);
  }
  const teaching = events.filter((e) => eventKind(e) === 'teaching');
  const activities = events.filter((e) => eventKind(e) !== 'teaching');
  const outsidePeriods = teaching.filter(
    (e) =>
      !e.importedClass?.periods?.length &&
      (!inferPeriods(e.start, e.end).length ||
        (e.endDate && e.endDate !== e.date)),
  );
  const [draft, setDraft] = useState<DemoEvent | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<DemoEvent | null>(null);
  const [series, setSeries] = useState<Series | null>(null);
  const [working, setWorking] = useState(false);
  const [lifecycleTarget, setLifecycleTarget] =
      useState<LifecycleTarget | null>(null),
    [cancelTarget, setCancelTarget] = useState<DemoEvent | null>(null);
  const base = new Date(`${date}T12:00:00Z`);
  const monthStart = date.slice(0, 7) + '-01';
  const monthOffset = (new Date(`${monthStart}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start =
    view === 'week'
      ? shiftDate(date, -((base.getUTCDay() + 6) % 7))
      : view === 'month'
        ? shiftDate(monthStart, -monthOffset)
        : date;
  const count =
    view === 'week'
      ? 7
      : view === 'day'
        ? 1
        : Math.ceil(
            (monthOffset +
              new Date(
                Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0),
              ).getUTCDate()) /
              7,
          ) * 7;
  const days = Array.from({ length: count }, (_, i) => shiftDate(start, i));
  useEffect(() => {
    if (mode === 'api')
      loadEvents(start, shiftDate(start, count - 1)).catch(() => {});
  }, [mode, start, count, loadEvents]);
  function navigate(amount: number) {
    if (view === 'month') {
      const next = new Date(`${date}T12:00:00Z`);
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + amount);
      setDate(next.toISOString().slice(0, 10));
    } else setDate(shiftDate(date, amount * (view === 'week' ? 7 : 1)));
  }
  function openEvent(event?: DemoEvent) {
    setError('');
    setDraft(
      event
        ? { ...event, editOccurrence: !!event.weekdays?.length }
        : {
            id: crypto.randomUUID(),
            title: '',
            date,
            start: '07:30',
            end: '08:15',
            location: '',
            category: 'class',
          },
    );
  }
  async function loadSeries(event: DemoEvent, edit: boolean) {
    setWorking(true);
    setError('');
    try {
      const raw = await api<Series>(`/events/${event.seriesId ?? event.id}`);
      const normalized = {
        ...raw,
        date: raw.date.slice(0, 10),
        recurrenceEnd: raw.recurrenceEnd?.slice(0, 10),
        editOccurrence: false,
      };
      setSelected(null);
      if (edit) {
        setDraft(normalized);
      } else setSeries(normalized);
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : 'Không thể tải chuỗi lặp.',
      );
    } finally {
      setWorking(false);
    }
  }
  function createAt(day: string, time: string, suggestedEnd?: string) {
    openEvent();
    const hour = Number(time.slice(0, 2));
    setDraft({
      id: crypto.randomUUID(),
      title: '',
      date: day,
      start: time,
      end:
        suggestedEnd ??
        (hour >= 23
          ? '23:59'
          : `${String(hour + 1).padStart(2, '0')}:${time.slice(3, 5)}`),
      location: '',
      category: 'class',
    });
  }
  const conflictIds =
    mode === 'api'
      ? eventConflicts.flatMap((c) => [c.first, c.second])
      : events
          .filter((a) =>
            events.some(
              (b) =>
                b.id !== a.id &&
                b.date === a.date &&
                a.start < b.end &&
                b.start < a.end,
            ),
          )
          .map((e) => e.id);
  const existing =
    !!draft && events.some((e) => e.id === draft.id || e.seriesId === draft.id);
  return (
    <div className="calendar-workspace">
      <PageHeading
        eyebrow="SẮP XẾP THỜI GIAN"
        title="Lịch của tôi"
        description="Thời khóa biểu theo tiết UIT và lịch hoạt động theo giờ thực tế."
        action={
          <AddButton
            onClick={() => (tab === 'teaching' ? openEvent() : addActivity())}
          >
            {tab === 'teaching' ? 'Thêm buổi học' : 'Thêm hoạt động'}
          </AddButton>
        }
      />
      <div
        className="segmented calendar-main-tabs"
        role="tablist"
        aria-label="Loại lịch"
      >
        <button
          role="tab"
          aria-selected={tab === 'teaching'}
          className={tab === 'teaching' ? 'selected' : ''}
          onClick={() => setTab('teaching')}
        >
          Thời khóa biểu
        </button>
        <button
          role="tab"
          aria-selected={tab === 'activity'}
          className={tab === 'activity' ? 'selected' : ''}
          onClick={() => setTab('activity')}
        >
          Lịch hoạt động
        </button>
      </div>
      {tab === 'teaching' && (
        <button className="button secondary" onClick={() => setIcsOpen(true)}>
          Nhập lịch ICS
        </button>
      )}
      {mode === 'api' && tab === 'teaching' && (
        <Link href="/registration-plans" className="button secondary">
          Kế hoạch đăng ký & nhập thời khóa biểu
        </Link>
      )}
      <div className="calendar-toolbar">
        <div className="calendar-date-nav">
          <button className="button secondary" onClick={() => setDate(today)}>
            Hôm nay
          </button>
          <button
            className="icon-button"
            aria-label="Khoảng thời gian trước"
            onClick={() => navigate(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <button
            className="icon-button"
            aria-label="Khoảng thời gian sau"
            onClick={() => navigate(1)}
          >
            <ChevronRight size={19} />
          </button>
          <h2>
            {view === 'week'
              ? `${formatDate(start)} – ${formatDate(shiftDate(start, 6), { year: 'numeric' })}`
              : formatDate(date, {
                  month: 'long',
                  year: 'numeric',
                  day: view === 'day' ? 'numeric' : undefined,
                })}
          </h2>
          <Popover.Root>
            <Popover.Trigger asChild>
              <button className="button calendar-week-picker">
                <CalendarDays size={16} />
                {view === 'week' ? 'Chọn tuần' : 'Chọn ngày'}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                className="calendar-week-popover"
                sideOffset={8}
                align="start"
              >
                <label className="calendar-date-picker">
                  Chọn ngày trong tuần
                  <input
                    aria-label="Ngày đang xem"
                    type="date"
                    value={date}
                    onChange={(e) => {
                      if (e.target.value) setDate(e.target.value);
                    }}
                  />
                </label>
                <Popover.Close className="button secondary">Xong</Popover.Close>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
        <div className="segmented">
          {(
            [
              { id: 'day', label: 'Ngày' },
              { id: 'week', label: 'Tuần' },
              { id: 'month', label: 'Tháng' },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              aria-pressed={view === option.id}
              className={view === option.id ? 'selected' : ''}
              onClick={() => setView(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <p className="calendar-zone">
        Múi giờ: {user?.timezone ?? 'Asia/Ho_Chi_Minh'} · Sự kiện bắt đầu và kết
        thúc theo giờ thực tế đã lưu.
      </p>
      {eventsError && (
        <div className="warning-callout" role="alert">
          {eventsError}
          <button
            className="button secondary"
            onClick={() =>
              loadEvents(start, shiftDate(start, count - 1)).catch(() => {})
            }
          >
            Thử tải lại lịch
          </button>
        </div>
      )}
      {eventsLoading && (
        <p role="status" className="loading-inline">
          Đang tải lịch…
        </p>
      )}
      {eventsWarnings.map((message) => (
        <p className="warning-callout" key={message} role="alert">
          {message} Bản gốc vẫn được giữ; các sự kiện khác tiếp tục hiển thị.
        </p>
      ))}
      {!eventsError && conflictIds.length > 0 && (
        <p className="warning-callout">
          <Info size={16} />
          Có sự kiện trùng giờ giữa các lịch. Không sự kiện nào bị tự động thay
          đổi.
        </p>
      )}
      {!eventsError && eventConflicts.length > 0 && (
        <details className="warning-callout">
          <summary>Xem các khoảng giờ bị trùng</summary>
          {eventConflicts.slice(0, 30).map((c) => {
            const a = events.find((e) => e.id === c.first),
              b = events.find((e) => e.id === c.second);
            return a && b ? (
              <p key={`${a.id}:${b.id}`}>
                {a.date}: {a.title} ({a.start}–{a.end}) trùng {b.title} (
                {b.start}–{b.end}).
              </p>
            ) : null;
          })}
        </details>
      )}
      {events.some((e) => e.endUnknown) && (
        <p className="warning-callout">
          Có sự kiện chưa rõ giờ kết thúc; chưa đủ dữ liệu để kiểm tra toàn bộ
          xung đột.
        </p>
      )}
      {!eventsError &&
        !eventsLoading &&
        !(tab === 'teaching' ? teaching : activities).some((e) =>
          days.includes(e.date),
        ) && (
          <p className="calendar-empty" role="status">
            {tab === 'teaching'
              ? 'Chưa có buổi học trong khoảng thời gian này.'
              : 'Chưa có hoạt động nào. Hãy thêm lịch thi, deadline hoặc sự kiện cá nhân.'}
          </p>
        )}
      {tab === 'activity' ? (
        <ActivityCalendar
          days={days}
          date={date}
          today={today}
          events={eventsError ? [] : activities}
          view={view}
          onSelect={selectEvent}
          onCreate={addActivity}
        />
      ) : view !== 'month' ? (
        <PersonalTimetable
          days={days}
          today={today}
          events={
            eventsError
              ? []
              : teaching.filter((e) => !outsidePeriods.includes(e))
          }
          conflictIds={conflictIds}
          onSelect={selectEvent}
          onCreate={createAt}
        />
      ) : (
        <MonthCalendar
          days={days}
          month={date.slice(0, 7)}
          today={today}
          events={eventsError ? [] : teaching}
          conflictIds={conflictIds}
          onSelect={(event) => {
            setError('');
            selectEvent(event);
          }}
          onCreate={(day) => createAt(day, '09:00')}
        />
      )}
      {tab === 'teaching' && outsidePeriods.length > 0 && (
        <section className="activity-agenda">
          <h3>Buổi học ngoài khung tiết</h3>
          <p className="field-help">
            Giữ nguyên giờ thực tế; không quy đổi sang số tiết.
          </p>
          {outsidePeriods.map((e) => (
            <button
              className="activity-entry kind-teaching"
              key={e.id}
              onClick={() => selectEvent(e)}
            >
              <strong>{e.title}</strong>
              <span>
                {formatDate(e.date)} ·{' '}
                {e.allDay ? 'Cả ngày' : `${e.start}–${e.end}`} ·{' '}
                {e.location || 'Chưa có địa điểm'}
              </span>
            </button>
          ))}
        </section>
      )}
      {icsOpen && <IcsImportDialog onClose={() => setIcsOpen(false)} />}
      {activeActivity && (
        <ActivityDialog
          key={activeActivity.event.id}
          initial={activeActivity.event}
          existing={activeActivity.existing}
          onClose={() => {
            setActivity(null);
            setRequestedDismissed(true);
          }}
        />
      )}
      {!eventsError && cancelledEvents.some((e) => days.includes(e.date)) && (
        <section
          className="calendar-cancelled-list"
          aria-label="Buổi học đã hủy"
        >
          <h3>Buổi học đã hủy</h3>
          <p className="field-help">
            Chỉ hủy buổi trên lịch; xác nhận nhóm lớp vẫn giữ nguyên.
          </p>
          {cancelledEvents
            .filter((e) => days.includes(e.date))
            .map((event) => (
              <div key={event.id}>
                <span>
                  {event.importedClass?.code ?? event.title} ·{' '}
                  {formatDate(event.date)} · {event.start}–{event.end}
                </span>
                <button
                  className="button secondary"
                  disabled={working}
                  aria-label={`Khôi phục buổi học ${event.importedClass?.code ?? event.title} ngày ${event.date}`}
                  onClick={async () => {
                    setWorking(true);
                    setError('');
                    try {
                      await api(
                        `/events/${event.seriesId ?? event.id}/exceptions/${event.occurrenceDate ?? event.date}`,
                        'DELETE',
                      );
                      notify(
                        'Đã khôi phục buổi học; xác nhận nhóm không thay đổi.',
                      );
                      await reload();
                    } catch (issue) {
                      setError(
                        issue instanceof Error
                          ? issue.message
                          : 'Không khôi phục được buổi học.',
                      );
                    } finally {
                      setWorking(false);
                    }
                  }}
                >
                  Khôi phục buổi học
                </button>
              </div>
            ))}
        </section>
      )}
      {error && !selected && !draft && !series && !cancelTarget && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="calendar-bottom">
        <div>
          <span>
            <i className="dot timetable-lecture-dot" />
            LT / lớp nhập tay
          </span>
          <span>
            <i className="dot timetable-practice-dot" />
            Thực hành
          </span>
          <span>
            <i className="dot timetable-personal-dot" />
            Hoạt động cá nhân
          </span>
        </div>
        <p>
          <Info size={14} />
          Mục tiêu học tập có lịch riêng, không hiển thị tại đây.
        </p>
      </div>
      <div className="info-callout">
        <CalendarDays size={19} />
        <span>
          {tab === 'activity'
            ? 'Lịch thi, deadline và hoạt động dùng giờ thực tế. Deadline là mốc đến hạn; hoàn thành không xóa lịch sử.'
            : mode === 'demo'
              ? 'Sự kiện trong bản trải nghiệm chỉ được giữ trong phiên hiện tại.'
              : 'Sự kiện mới chỉ áp dụng cho các ngày đã chọn trong tuần đang xem. Lịch cũ và lớp từ tệp UIT vẫn giữ nguyên.'}
        </span>
      </div>
      {selected && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open && !working) setSelected(null);
          }}
          title="Chi tiết sự kiện"
          pending={working}
          description={`${formatDate(selected.date, { year: 'numeric' })} · ${selected.importedClass ? 'Lớp học UIT từ tệp nhập' : categoryLabels[selected.category]}`}
        >
          <div className="event-details form-stack">
            <h2>{selected.title}</h2>
            <p>
              <Clock3 size={17} />
              {selected.start} – {selected.end} ·{' '}
              {selected.timezone ?? user?.timezone ?? 'Asia/Ho_Chi_Minh'}
            </p>
            <p>
              <MapPin size={17} />
              {selected.location || 'Chưa có địa điểm'}
            </p>
            <p className="preserve-lines">
              {selected.description || 'Chưa có mô tả.'}
            </p>
            {selected.importedClass && (
              <div className="info-callout">
                <span>
                  {selected.importedClass.code} · {selected.importedClass.name}{' '}
                  · {selected.importedClass.format}
                  <br />
                  {selected.importedClass.periods.length > 0 && (
                    <>
                      {periodLabel(selected.importedClass.periods)} · Theo tệp
                      nguồn
                      <br />
                    </>
                  )}
                  Giảng viên:{' '}
                  {selected.importedClass.lecturer || 'Chưa có thông tin'}
                  <br />
                  Thông tin môn từ tệp UIT; ngày, giờ và phòng hiện tại theo sự
                  kiện đã lưu.
                </span>
              </div>
            )}
            {selected.importedClass?.confirmation && (
              <p className="info-callout">
                {selected.importedClass.confirmation.state === 'confirmed'
                  ? 'Nhóm được tự xác nhận trong MyUIT. Đây không phải xác minh đăng ký của trường.'
                  : selected.importedClass.confirmation.state === 'retained'
                    ? 'Lịch được giữ sau khi hủy xác nhận. Những buổi này không còn thể hiện xác nhận của phương án đã hủy.'
                    : 'Lịch nhập dự kiến, chưa gắn với xác nhận nhóm trong MyUIT.'}
              </p>
            )}
            {!!selected.weekdays?.length && (
              <p className="info-callout">
                <Repeat2 size={17} />
                Lặp hằng tuần · Lần diễn ra ngày {formatDate(selected.date)}
                {selected.recurrenceEnd
                  ? ` · Đến ${formatDate(selected.recurrenceEnd.slice(0, 10))}`
                  : ''}
              </p>
            )}
            {conflictIds.includes(selected.id) && (
              <p className="warning-callout">
                Sự kiện này trùng giờ với hoạt động khác.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="event-scope-actions">
              {mode === 'api' && selected.importedClass && (
                <button
                  className="button secondary"
                  disabled={working}
                  onClick={() => {
                    setCancelTarget(selected);
                    setSelected(null);
                    setError('');
                  }}
                >
                  Hủy buổi học này
                </button>
              )}
              {selected.importedClass?.confirmation?.groups.map((group) => (
                <button
                  className="button danger-text"
                  disabled={working}
                  key={group.id}
                  onClick={() => {
                    setLifecycleTarget({
                      planId: group.planId,
                      kind: 'group',
                      groupId: group.id,
                    });
                    setSelected(null);
                  }}
                >
                  Gỡ lịch nhóm lớp · {group.planTitle}
                </button>
              ))}
              <button
                className="button primary"
                disabled={working}
                onClick={() => {
                  setSelected(null);
                  openEvent(selected);
                }}
              >
                <Pencil size={16} />
                {selected.weekdays?.length
                  ? 'Sửa lần diễn ra này'
                  : 'Chỉnh sửa sự kiện'}
              </button>
              {mode === 'api' && !!selected.weekdays?.length && (
                <>
                  <button
                    className="button secondary"
                    disabled={working}
                    onClick={() => loadSeries(selected, true)}
                  >
                    Sửa cả chuỗi
                  </button>
                  <button
                    className="button secondary"
                    disabled={working}
                    onClick={() => loadSeries(selected, false)}
                  >
                    Các lần đã điều chỉnh / hủy
                  </button>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
      {series && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open && !working) setSeries(null);
          }}
          title="Điều chỉnh lịch lặp"
          pending={working}
          description={series.title}
        >
          <div className="form-stack">
            <p>
              Khôi phục sẽ bỏ thay đổi của ngày đã chọn và dùng lại giờ, tên,
              địa điểm của lịch gốc.
            </p>
            {series.exceptions.length ? (
              series.exceptions.map((exception) => (
                <div className="exception-row" key={exception.date}>
                  <span>
                    {formatDate(exception.date.slice(0, 10), {
                      year: 'numeric',
                    })}{' '}
                    · {exception.cancelled ? 'Đã hủy' : 'Đã điều chỉnh'}
                  </span>
                  <button
                    className="button secondary"
                    disabled={working}
                    onClick={async () => {
                      setWorking(true);
                      setError('');
                      try {
                        await api(
                          `/events/${series.id}/exceptions/${exception.date.slice(0, 10)}`,
                          'DELETE',
                        );
                        setSeries({
                          ...series,
                          exceptions: series.exceptions.filter(
                            (e) => e.date !== exception.date,
                          ),
                        });
                        await loadEvents(start, shiftDate(start, count - 1));
                      } catch (issue) {
                        setError(
                          issue instanceof Error
                            ? issue.message
                            : 'Không thể khôi phục.',
                        );
                      } finally {
                        setWorking(false);
                      }
                    }}
                  >
                    <RotateCcw size={15} />
                    Khôi phục
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">
                Chưa có lần diễn ra nào được điều chỉnh hoặc hủy.
              </p>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
      {lifecycleTarget && (
        <ConfirmationManagementDialog
          key={`${lifecycleTarget.planId}:${lifecycleTarget.groupId}`}
          target={lifecycleTarget}
          onClose={() => setLifecycleTarget(null)}
          onComplete={async () => {
            setLifecycleTarget(null);
            try {
              await reload();
            } catch {
              setError(
                'Đã cập nhật nhóm. Vui lòng tải lại lịch để xem trạng thái mới.',
              );
            }
          }}
        />
      )}
      <Modal
        open={!!cancelTarget}
        pending={working}
        title="Hủy buổi học này?"
        description="Chỉ ẩn lần diễn ra này khỏi lịch, không hủy xác nhận nhóm LT/TH và không thay đổi đăng ký trên hệ thống trường."
        onOpenChange={(open) => {
          if (!open && !working) setCancelTarget(null);
        }}
      >
        {cancelTarget && (
          <div className="form-stack">
            <p>{cancelTarget.title}</p>
            <p>
              {formatDate(cancelTarget.date)} · {cancelTarget.start}–
              {cancelTarget.end}
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button secondary"
                disabled={working}
                onClick={() => setCancelTarget(null)}
              >
                Quay lại
              </button>
              <button
                className="button danger"
                disabled={working}
                onClick={async () => {
                  setWorking(true);
                  setError('');
                  try {
                    await api(
                      `/events/${cancelTarget.seriesId ?? cancelTarget.id}/exceptions/${cancelTarget.occurrenceDate ?? cancelTarget.date}`,
                      'PUT',
                      { cancelled: true },
                    );
                    setCancelTarget(null);
                    notify(
                      'Đã hủy riêng buổi học; xác nhận nhóm vẫn được giữ.',
                    );
                    try {
                      await reload();
                    } catch {
                      setError('Đã hủy buổi học. Vui lòng tải lại lịch.');
                    }
                  } catch (issue) {
                    setError(
                      issue instanceof Error
                        ? issue.message
                        : 'Không hủy được buổi học.',
                    );
                  } finally {
                    setWorking(false);
                  }
                }}
              >
                {working ? 'Đang cập nhật…' : 'Xác nhận hủy buổi học'}
              </button>
            </div>
          </div>
        )}
      </Modal>
      {draft && (
        <Modal
          open
          pending={working}
          onOpenChange={(open) => {
            if (!open && !busy && !working) setDraft(null);
          }}
          title={
            existing
              ? draft.editOccurrence
                ? 'Sửa lần diễn ra'
                : 'Chỉnh sửa sự kiện'
              : 'Thêm buổi học'
          }
          description={
            mode === 'demo'
              ? 'Sự kiện minh họa được lưu trong bộ nhớ phiên.'
              : 'Buổi học được lưu trên thiết bị. Trùng giờ có cảnh báo và vẫn được phép lưu.'
          }
        >
          <WeeklyEventEditor
            key={draft.id}
            draft={draft}
            existing={existing}
            events={events}
            onBusyChange={setWorking}
            onClose={() => setDraft(null)}
            onManage={() => {
              setSelected(draft);
              setDraft(null);
            }}
            onSaved={async () => {
              setDraft(null);
              if (mode === 'api')
                await loadEvents(start, shiftDate(start, count - 1)).catch(() =>
                  notify(
                    'Đã lưu thay đổi. Hãy tải lại lịch để cập nhật danh sách.',
                  ),
                );
            }}
          />
        </Modal>
      )}
    </div>
  );
}
