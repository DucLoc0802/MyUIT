'use client';
import Link from 'next/link';
import { DateTime } from 'luxon';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import { campusHref } from '@/shell/navigation/routes';
import { campusRouteHref } from '../../../../shared/campus-protocol';
import { kindLabels } from '@/domain/calendar/calendar-model';
import { useCampusDay } from './campus-day/use-campus-day';
import './styles/smart-campus.css';

export function CampusDay() {
  const day = useCampusDay();
  const clock = (instant: number) =>
    DateTime.fromMillis(instant, { zone: day.zone }).toFormat('HH:mm');
  const shift = (days: number) =>
    day.setDate(DateTime.fromISO(day.date).plus({ days }).toISODate()!);
  return (
    <section
      className="smart-campus campus-day"
      aria-labelledby="campus-day-title"
    >
      <header className="smart-campus-heading">
        <h1 id="campus-day-title">Ngày ở campus</h1>
        <p>Lịch đã lưu và những địa điểm trong ngày của bạn.</p>
      </header>
      <div className="campus-day-controls">
        <button
          className="button secondary"
          aria-label="Ngày trước"
          onClick={() => shift(-1)}
        >
          <ArrowLeft size={18} />
        </button>
        <label>
          <span>Ngày xem lịch</span>
          <input
            type="date"
            value={day.date}
            onChange={(e) => day.setDate(e.target.value)}
          />
        </label>
        <button
          className="button secondary"
          aria-label="Ngày sau"
          onClick={() => shift(1)}
        >
          <ArrowRight size={18} />
        </button>
        <button
          className="button secondary"
          onClick={() => day.setDate(day.today)}
        >
          Hôm nay
        </button>
      </div>
      <p className="campus-source-note">
        {DateTime.fromISO(day.date)
          .setLocale('vi')
          .toFormat('cccc, dd/MM/yyyy')}{' '}
        · {day.zone}
      </p>
      {day.loading ? (
        <p role="status">Đang đọc lịch trong ngày…</p>
      ) : day.error ? (
        <p role="alert">
          {day.error}{' '}
          <button className="button secondary" onClick={day.retry}>
            Thử lại
          </button>
        </p>
      ) : (
        <>
          {day.warnings.map((w) => (
            <p role="status" key={w}>
              {w}
            </p>
          ))}
          <div className="campus-day-summary" role="status">
            <strong>
              {day.model.active.length
                ? `Đang học · ${day.model.active.map((r) => r.event.title).join(' / ')}`
                : day.model.next
                  ? `Lớp tiếp theo · ${clock(day.model.next.start)}`
                  : day.model.classes.some(
                        (r) => r.event.allDay && r.end > day.now,
                      )
                    ? 'Có buổi học cả ngày.'
                    : day.model.classes.length
                      ? 'Các buổi học trong ngày đã kết thúc.'
                      : day.date === day.today
                        ? 'Chưa có lịch học hôm nay.'
                        : 'Chưa có buổi học trong ngày được chọn.'}
            </strong>
            {day.model.next && !day.model.active.length && (
              <span>
                {day.model.next.event.title} ·{' '}
                {day.model.next.event.location || 'Chưa có địa điểm'}
              </span>
            )}
            {day.model.next && !!day.model.active.length && (
              <span>
                Tiếp theo · {clock(day.model.next.start)} ·{' '}
                {day.model.next.event.title} ·{' '}
                {day.model.next.event.location || 'Chưa có địa điểm'}
              </span>
            )}
            {day.model.active.length > 1 && (
              <span>
                Các buổi học đang trùng giờ. Kiểm tra lại lịch trước khi di
                chuyển.
              </span>
            )}
          </div>
          {!day.model.rows.length && (
            <div className="campus-empty">
              <p>Chưa có hoạt động trong ngày được chọn.</p>
              {!day.hasImported && (
                <Link className="button secondary" href="/calendar?import=ics">
                  Nhập lịch ICS
                </Link>
              )}
              <Link className="button secondary" href="/campus-services">
                Tìm dịch vụ sinh viên
              </Link>
            </div>
          )}
          {!!day.model.rows.length && (
            <>
              <h2 className="campus-section-title">Lịch trong ngày</h2>
              <ol className="campus-day-timeline">
                {day.model.rows.map((row) => (
                  <li
                    key={row.event.id}
                    data-active={row.start <= day.now && row.end > day.now}
                  >
                    <div className="campus-day-time">
                      {row.event.allDay ? (
                        'Cả ngày'
                      ) : (
                        <>
                          <time>{clock(row.start)}</time>
                          <small>
                            {row.event.endUnknown
                              ? 'Chưa rõ giờ kết thúc'
                              : clock(row.end)}
                          </small>
                        </>
                      )}
                    </div>
                    <div className="campus-day-event">
                      <h3>{row.event.title}</h3>
                      <span className="campus-event-kind">
                        {kindLabels[row.kind]}
                        {row.event.modified ? ' · Đã điều chỉnh' : ''}
                      </span>
                      <p>{row.event.location || 'Chưa có địa điểm'}</p>
                      {row.overlaps.length > 0 && (
                        <p className="campus-data-note">
                          Trùng giờ với {row.overlaps.length} hoạt động khác.
                        </p>
                      )}
                      {row.event.location &&
                        !row.room &&
                        day.locations.status === 'ready' && (
                          <p className="campus-data-note">
                            Chưa nhận diện địa điểm trong campus; giữ nguyên
                            thông tin lịch.
                          </p>
                        )}
                      {row.room && (
                        <Link
                          className="button secondary"
                          href={campusHref(row.room.name)}
                          aria-label={`Xem ${row.room.name} của ${row.event.title} trên bản đồ`}
                        >
                          <MapPin size={16} />
                          Xem {row.room.name} trên bản đồ
                        </Link>
                      )}
                      <Link
                        className="campus-calendar-link"
                        href={`/calendar?date=${row.event.date}&event=${encodeURIComponent(row.event.id)}${row.kind !== 'teaching' ? '&view=activity' : ''}`}
                      >
                        Mở trong lịch
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
          {day.locations.error && (
            <p role="alert">
              {day.locations.error}{' '}
              <button
                className="button secondary"
                onClick={day.locations.retry}
              >
                Thử lại địa điểm
              </button>
            </p>
          )}
          {!!day.model.journey.length && (
            <section aria-labelledby="journey-title">
              <h2 id="journey-title" className="campus-section-title">
                Địa điểm trong ngày
              </h2>
              <p className="campus-source-note">
                Theo thứ tự lịch đã lưu. Chọn từng địa điểm hoặc yêu cầu iMap
                kiểm tra một chặng; đây chưa phải tuyến đường liên tục.
              </p>
              <ol className="campus-journey">
                {day.model.journey.map((stop, index) => {
                  const previous = day.model.journey[index - 1];
                  return (
                    <li key={`${stop.room.id}-${index}`}>
                      {previous && (
                        <div className="campus-journey-segment">
                          {stop.canRouteFromPrevious ? (
                            <Link
                              className="button secondary"
                              href={campusRouteHref(
                                previous.room.name,
                                stop.room.name,
                              )}
                            >
                              Kiểm tra đường {previous.room.name} →{' '}
                              {stop.room.name}
                            </Link>
                          ) : (
                            <p>
                              {previous.end > stop.sessions[0]!.start
                                ? 'Lịch trùng giờ — không ghép thành chặng di chuyển.'
                                : 'Có hoạt động khác giữa hai địa điểm; mở từng nơi để kiểm tra.'}
                            </p>
                          )}
                        </div>
                      )}
                      <div className="campus-journey-stop">
                        <Link href={campusHref(stop.room.name)}>
                          {stop.room.name}
                        </Link>
                        <span>
                          Tòa {stop.room.belongsTo}
                          {stop.room.floor !== undefined
                            ? ` · tầng ${stop.room.floor}`
                            : ''}
                        </span>
                      </div>
                      <ul>
                        {stop.sessions.map((row) => (
                          <li key={row.event.id}>
                            {clock(row.start)} · {row.event.title}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
          {!day.hasImported && !!day.model.rows.length && (
            <p>
              <Link href="/calendar?import=ics">Nhập thêm lịch ICS</Link>
            </p>
          )}
        </>
      )}
    </section>
  );
}
