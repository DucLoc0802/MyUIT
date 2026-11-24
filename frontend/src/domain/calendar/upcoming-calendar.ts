import { DateTime } from 'luxon';
import type { LocalEvent } from '../../local-db/types.ts';
import { expandIcs } from './ics-calendar.ts';
import { expandLocalCalendar } from './local-calendar.ts';
import { eventInstant } from './calendar-model.ts';

// Upcoming awareness is bounded to one year. Overdue deadlines are searched
// from their original date until five incomplete instances per series are found.
export function upcomingCalendar(raw: LocalEvent[], now: DateTime) {
  const relevant = raw.filter(
    (e) => e.kind === 'exam' || e.kind === 'deadline',
  );
  const ordinary = relevant.filter((e) => !e.ics && !e.weekdays?.length);
  const from = now.minus({ days: 31 }).toISODate()!,
    to = now.plus({ days: 335 }).toISODate()!;
  const expanded = expandLocalCalendar(
    relevant.filter((e) => !ordinary.includes(e)),
    from,
    to,
  );
  const items: LocalEvent[] = [
    ...ordinary,
    ...expanded.items.map((e) => ({ ...e, category: 'personal' as const })),
  ];
  const warnings = [...expanded.warnings];
  const budget = { remaining: 10000 };
  for (const event of relevant.filter(
    (e) => e.ics && e.kind === 'deadline' && e.date < from,
  )) {
    let cursor = DateTime.fromISO(event.date, {
      zone: event.timezone ?? now.zoneName!,
    });
    let found = 0,
      windows = 0;
    try {
      while (cursor < now && found < 5) {
        if (++windows > 50)
          throw new Error(
            'Lịch quá cũ; hãy kiểm tra lịch sử trong Lịch hoạt động.',
          );
        const last = DateTime.min(cursor.plus({ days: 366 }), now).toISODate()!;
        const overdue = expandIcs(
          event,
          cursor.toISODate()!,
          last,
          event.timezone,
          budget,
        )
          .filter((e) => !e.completedAt && eventInstant(e) < now.toMillis())
          .slice(0, 5 - found);
        items.push(...overdue);
        found += overdue.length;
        cursor = DateTime.fromISO(last, { zone: cursor.zone }).plus({
          days: 1,
        });
      }
    } catch (error) {
      warnings.push(
        `${event.title}: ${error instanceof Error ? error.message : 'Chưa đọc được hết lịch sử.'}`,
      );
    }
  }
  return {
    items: [...new Map(items.map((e) => [e.id, e])).values()],
    warnings,
  };
}
