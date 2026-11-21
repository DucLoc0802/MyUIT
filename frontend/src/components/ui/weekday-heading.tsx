import { weekdayName, shortDate } from '@/domain/timetable/personal-timetable';
export function WeekdayHeading({
  date,
  today,
}: {
  date: string;
  today: string;
}) {
  return (
    <span
      className="calendar-weekday"
      aria-current={date === today ? 'date' : undefined}
    >
      <strong>
        {
          ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][
            (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7
          ]
        }
      </strong>
      <small>
        <time
          dateTime={date}
          aria-label={`${weekdayName(date)} ${shortDate(date)}${date === today ? ' · Hôm nay' : ''}`}
        >
          {Number(date.slice(8))}
        </time>
      </small>
    </span>
  );
}
