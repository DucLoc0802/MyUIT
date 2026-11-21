import ICAL from 'ical.js';
import { DateTime } from 'luxon';
import type { LocalEvent } from '../../local-db/types.ts';
import type { EventKind } from './calendar-model.ts';
import {
  normalizePortalClasses,
  type PortalCatalogEntry,
} from './uit-portal-ics.ts';

export const MAX_ICS_BYTES = 1024 * 1024;
const MAX_STEPS = 20000;
export interface IcsCandidate {
  event: LocalEvent;
  suggested: EventKind | '';
  warnings: string[];
}
function text(component: ICAL.Component, name: string) {
  return String(component.getFirstPropertyValue(name) ?? '');
}
export function suggestKind(title: string): EventKind | '' {
  const t = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/deadline|han nop|due date/.test(t)) return 'deadline';
  if (/\bthi\b|exam|quiz|kiem tra|bao ve|presentation/.test(t)) return 'exam';
  if (/buoi hoc|hoc bu|lop hoc|lecture|thuc hanh|\bLT\b|\bTH\b/i.test(t))
    return 'teaching';
  return '';
}
function rootFor(raw: string) {
  return new ICAL.Component(ICAL.parse(raw));
}
function checkComponent(c: ICAL.Component, root: ICAL.Component) {
  if (c.hasProperty('dtend') && c.hasProperty('duration'))
    throw new Error('VEVENT không được có đồng thời DTEND và DURATION.');
  if (
    c.hasProperty('dtstart') &&
    c.hasProperty('dtend') &&
    c.getFirstProperty('dtstart')!.type !== c.getFirstProperty('dtend')!.type
  )
    throw new Error('DTSTART và DTEND phải có cùng kiểu ngày / thời gian.');
  const revision = Number(c.getFirstPropertyValue('sequence') ?? 0);
  if (!Number.isSafeInteger(revision) || revision < 0)
    throw new Error('SEQUENCE không hợp lệ.');
  for (const p of [
    ...c.getAllProperties('dtstart'),
    ...c.getAllProperties('dtend'),
    ...c.getAllProperties('recurrence-id'),
    ...c.getAllProperties('rdate'),
    ...c.getAllProperties('exdate'),
  ]) {
    const tz = p.getParameter('tzid');
    if (
      typeof tz === 'string' &&
      !DateTime.now().setZone(tz).isValid &&
      !root.getAllSubcomponents('vtimezone').some((z) => text(z, 'tzid') === tz)
    )
      throw new Error(`Múi giờ chưa được hỗ trợ: ${tz}.`);
  }
  for (const rule of c.getAllProperties('rrule')) {
    const r = rule.getFirstValue() as ICAL.Recur;
    if (
      !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(r.freq) ||
      r.interval < 1 ||
      r.interval > 366 ||
      (r.count !== null && r.count > 10000) ||
      /BYSECOND|BYMINUTE|BYHOUR/.test(r.toString())
    )
      throw new Error(
        'Quy tắc lặp vượt giới hạn an toàn hoặc chưa được hỗ trợ.',
      );
  }
  if (
    c.getAllProperties('rrule').length > 1 ||
    c.hasProperty('exrule') ||
    c.getAllProperties('rdate').some((p) => p.type === 'period') ||
    c.getFirstProperty('recurrence-id')?.getParameter('range')
  )
    throw new Error(
      'Lịch có cấu trúc lặp chưa hỗ trợ chính xác (EXRULE, nhiều RRULE, PERIOD hoặc RANGE).',
    );
}
function instant(time: ICAL.Time, floatingZone: string) {
  const tz = time.zone.tzid;
  if (tz === 'floating' || time.isDate)
    return DateTime.fromISO(time.toString(), { zone: floatingZone });
  if (tz === 'UTC') return DateTime.fromISO(time.toString(), { zone: 'UTC' });
  if (time.zone.component)
    return DateTime.fromJSDate(time.toJSDate(), { zone: 'UTC' });
  if (DateTime.now().setZone(tz).isValid)
    return DateTime.fromISO(time.toString(), { zone: tz });
  return DateTime.fromJSDate(time.toJSDate(), { zone: 'UTC' });
}
const displayClock = (value: DateTime) =>
  value.toFormat(value.second ? 'HH:mm:ss' : 'HH:mm');
export function expandIcs(
  event: LocalEvent,
  from: string,
  to: string,
  displayZone = event.timezone ?? 'Asia/Ho_Chi_Minh',
  budget?: { remaining: number },
): LocalEvent[] {
  if (!event.ics) return [];
  const root = rootFor(event.ics.calendar);
  const components = root.getAllSubcomponents('vevent');
  const master = components.find((c) => !c.hasProperty('recurrence-id'));
  if (!master || text(master, 'status').toUpperCase() === 'CANCELLED')
    return [];
  const series = new ICAL.Event(master);
  const rule = master.getFirstPropertyValue('rrule') as ICAL.Recur | null;
  if (
    rule?.freq === 'DAILY' &&
    !rule.count &&
    DateTime.fromISO(from).diff(
      DateTime.fromISO(series.startDate.toString().slice(0, 10)),
      'days',
    ).days /
      rule.interval >
      MAX_STEPS
  )
    throw new Error(
      'Lịch ngày bắt đầu quá xa khoảng đang xem; hãy dùng tệp giới hạn trong học kỳ.',
    );
  const exceptions = components.filter((c) => c.hasProperty('recurrence-id'));
  const cancelledKeys = new Set(
    exceptions
      .filter((c) => text(c, 'status').toUpperCase() === 'CANCELLED')
      .map((c) => String(c.getFirstPropertyValue('recurrence-id'))),
  );
  exceptions
    .filter((c) => text(c, 'status').toUpperCase() !== 'CANCELLED')
    .forEach((c) => series.relateException(new ICAL.Event(c)));
  const iterator = series.iterator();
  const values: LocalEvent[] = [];
  const lower = DateTime.fromISO(from, { zone: displayZone })
    .startOf('day')
    .toMillis();
  const upper = DateTime.fromISO(to, { zone: displayZone })
    .endOf('day')
    .toMillis();
  let steps = 0;
  while (true) {
    if (++steps > MAX_STEPS)
      throw new Error(
        'Lịch lặp vượt 20.000 bước; hãy dùng tệp có thời gian hữu hạn gần học kỳ hiện tại.',
      );
    if (budget && --budget.remaining < 0)
      throw new Error(
        'Vượt ngân sách mở rộng lịch (10.000 bước). Hãy giảm số nguồn hoặc dùng tệp gần học kỳ.',
      );
    const next = iterator.next();
    if (!next) break;
    if (cancelledKeys.has(next.toString())) continue;
    const nominal = instant(next, displayZone).toMillis();
    // Moved exceptions are visited separately below, including moves into range.
    if (nominal > upper) break;
    const details = series.getOccurrenceDetails(next);
    const component = details.item.component;
    if (text(component, 'status').toUpperCase() === 'CANCELLED') continue;
    append(next.toString(), details.startDate, details.endDate, component);
    if (!series.isRecurring()) break;
  }
  for (const c of exceptions) {
    if (text(c, 'status').toUpperCase() === 'CANCELLED') continue;
    const ex = new ICAL.Event(c);
    append(ex.recurrenceId.toString(), ex.startDate, ex.endDate, c);
  }
  function append(
    key: string,
    start: ICAL.Time,
    end: ICAL.Time,
    component: ICAL.Component,
  ) {
    if (
      values.some((v) => v.recurrenceKey === key) ||
      text(component, 'status').toUpperCase() === 'CANCELLED'
    )
      return;
    const begins = instant(start, displayZone).setZone(displayZone);
    const finishes = instant(end, displayZone).setZone(displayZone);
    const patch = event.ics!.overrides?.[key];
    if (patch?.cancelled) return;
    let value: LocalEvent = {
      ...event,
      id: `${event.id}@${key}`,
      seriesId: event.id,
      recurrenceKey: key,
      date: begins.toISODate()!,
      start: displayClock(begins),
      end: displayClock(finishes),
      endDate: finishes.toISODate()!,
      allDay: start.isDate,
      title: text(component, 'summary') || event.title,
      description: text(component, 'description'),
      location: text(component, 'location'),
      ...patch,
    };
    if (event.kind === 'deadline')
      value = { ...value, end: value.start, endDate: value.date };
    const a = DateTime.fromISO(`${value.date}T${value.start}`, {
      zone: displayZone,
    }).toMillis();
    const b = DateTime.fromISO(`${value.endDate ?? value.date}T${value.end}`, {
      zone: displayZone,
    }).toMillis();
    if (
      a <= upper &&
      (event.kind === 'deadline' ? a >= lower : b > lower || a >= lower)
    )
      values.push(value);
  }
  return values;
}
export function parseIcs(
  raw: string,
  sourceId: string,
  zone = 'Asia/Ho_Chi_Minh',
  catalog: PortalCatalogEntry[] = [],
): IcsCandidate[] {
  if (new TextEncoder().encode(raw).length > MAX_ICS_BYTES)
    throw new Error('Tệp ICS vượt giới hạn 1 MB.');
  raw = raw.trim();
  if (
    !raw.trim().startsWith('BEGIN:VCALENDAR') ||
    !raw.trim().endsWith('END:VCALENDAR')
  )
    throw new Error('Nội dung không phải lịch VCALENDAR hợp lệ.');
  const root = rootFor(raw);
  const components = root.getAllSubcomponents('vevent');
  if (text(root, 'method').toUpperCase() === 'CANCEL')
    components.forEach((c) => c.updatePropertyWithValue('status', 'CANCELLED'));
  if (!components.length || components.length > 500)
    throw new Error('Lịch cần có từ 1 đến 500 VEVENT.');
  const groups = new Map<string, ICAL.Component[]>();
  for (const [index, c] of components.entries()) {
    const uid = text(c, 'uid') || `invalid-missing-uid-${index}`;
    groups.set(uid, [...(groups.get(uid) ?? []), c]);
  }
  const candidates = [...groups].map(([uid, group]) => {
    const warnings: string[] = [];
    const master =
      group.find((c) => !c.hasProperty('recurrence-id')) ?? group[0]!;
    const title = text(master, 'summary') || 'Sự kiện chưa có tên';
    const suggested = suggestKind(title);
    const calendar = new ICAL.Component('vcalendar');
    calendar.addPropertyWithValue('version', '2.0');
    if (text(root, 'prodid'))
      calendar.addPropertyWithValue('prodid', text(root, 'prodid'));
    root
      .getAllSubcomponents('vtimezone')
      .forEach((c) => calendar.addSubcomponent(new ICAL.Component(c.toJSON())));
    group.forEach((c) =>
      calendar.addSubcomponent(new ICAL.Component(c.toJSON())),
    );
    const event: LocalEvent = {
      id: `ics:${sourceId}:${uid}`,
      title,
      date: '',
      start: '00:00',
      end: '00:01',
      location: text(master, 'location'),
      description: text(master, 'description'),
      category: suggested === 'teaching' ? 'class' : 'personal',
      kind: suggested || undefined,
      schemaVersion: 2,
      timezone: zone,
      ics: {
        sourceId,
        uid,
        calendar: calendar.toString(),
        revision: Number(master.getFirstPropertyValue('sequence') ?? 0),
      },
    };
    try {
      if (!text(master, 'uid') || text(master, 'uid').length > 500)
        throw new Error('Sự kiện thiếu UID hợp lệ.');
      group.forEach((c) => checkComponent(c, root));
      if (group.filter((c) => !c.hasProperty('recurrence-id')).length !== 1)
        throw new Error('Cần đúng một sự kiện gốc cho mỗi UID.');
      const keys = group.map((c) =>
        String(c.getFirstPropertyValue('recurrence-id') ?? 'master'),
      );
      if (new Set(keys).size !== keys.length)
        throw new Error('Trùng định danh lần diễn ra.');
      if (
        !master.hasProperty('dtstart') &&
        text(master, 'status') !== 'CANCELLED'
      )
        throw new Error('Thiếu DTSTART.');
      if (master.hasProperty('dtstart')) {
        const model = new ICAL.Event(master);
        const begins = instant(model.startDate, zone).setZone(zone);
        const finishes = instant(model.endDate, zone).setZone(zone);
        if (
          !begins.isValid ||
          !finishes.isValid ||
          finishes.toMillis() < begins.toMillis()
        )
          throw new Error('Ngày hoặc khoảng giờ không hợp lệ.');
        event.date = begins.toISODate()!;
        event.start = displayClock(begins);
        event.end = displayClock(finishes);
        event.endDate = finishes.toISODate()!;
        event.allDay = model.startDate.isDate;
        if (finishes.toMillis() === begins.toMillis()) event.endUnknown = true;
        expandIcs(
          event,
          event.date,
          begins.plus({ years: 1 }).toISODate()!,
          zone,
        );
      }
    } catch (error) {
      warnings.push(
        error instanceof Error ? error.message : 'Không đọc được sự kiện.',
      );
    }
    return { event, suggested, warnings };
  });
  const normalized = normalizePortalClasses(
    candidates.map((c) => c.event),
    catalog,
  );
  return candidates.map((candidate, index) => ({
    ...candidate,
    event: normalized[index]!,
    suggested: normalized[index]!.portalClass
      ? ('teaching' as const)
      : candidate.suggested,
  }));
}
