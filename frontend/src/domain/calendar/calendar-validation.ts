import { DateTime } from 'luxon';
import type { LocalEvent, LocalTimetableImport } from '../../local-db/types.ts';
import { parseIcs } from './ics-calendar.ts';
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const validDate = (v: unknown) =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  DateTime.fromISO(v).isValid;
const validClock = (v: unknown) =>
  typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v);
const validInstant = (v: unknown) =>
  v === null || (typeof v === 'string' && DateTime.fromISO(v).isValid);
export function validateCalendarExtensions(
  event: LocalEvent,
  sources: LocalTimetableImport[],
) {
  const fail = () => {
    throw new Error(
      'Sự kiện, nguồn ICS hoặc chỉnh sửa lịch trong bản sao lưu không hợp lệ. Dữ liệu hiện có chưa thay đổi.',
    );
  };
  if (
    event.kind !== undefined &&
    !['teaching', 'exam', 'deadline', 'personal'].includes(event.kind)
  )
    fail();
  if (event.schemaVersion !== undefined && event.schemaVersion !== 2) fail();
  if (
    event.endDate !== undefined &&
    (!validDate(event.endDate) || event.endDate < event.date)
  )
    fail();
  for (const key of ['allDay', 'endUnknown'] as const)
    if (event[key] !== undefined && typeof event[key] !== 'boolean') fail();
  if (event.completedAt !== undefined && !validInstant(event.completedAt))
    fail();
  if (
    event.course !== undefined &&
    (typeof event.course !== 'string' || event.course.length > 1000)
  )
    fail();
  if (
    event.priority !== undefined &&
    !['low', 'normal', 'high'].includes(event.priority)
  )
    fail();
  if (
    event.examType !== undefined &&
    !['midterm', 'final', 'quiz', 'presentation', 'other'].includes(
      event.examType,
    )
  )
    fail();
  if (
    event.timezone !== undefined &&
    !DateTime.now().setZone(event.timezone).isValid
  )
    fail();
  if (event.ics !== undefined) {
    const ics = event.ics;
    if (
      !isObject(ics) ||
      typeof ics.sourceId !== 'string' ||
      !sources.some((s) => s.id === ics.sourceId && s.kind === 'ics') ||
      typeof ics.uid !== 'string' ||
      typeof ics.calendar !== 'string' ||
      !Number.isInteger(ics.revision) ||
      ics.revision < 0 ||
      !event.kind
    )
      fail();
    const parsed = parseIcs(ics.calendar, ics.sourceId, event.timezone);
    if (event.portalClass !== undefined) {
      const metadata = event.portalClass;
      const actual = parsed[0]?.event.portalClass;
      if (
        !isObject(metadata) ||
        !actual ||
        metadata.code !== actual.code ||
        metadata.courseCode !== actual.courseCode ||
        !['name', 'lecturer', 'format', 'sourceStart', 'sourceEnd'].every(
          (key) => typeof metadata[key as keyof typeof metadata] === 'string',
        ) ||
        !['lecture', 'practice', 'other'].includes(metadata.component) ||
        !['explicit', 'catalog', 'paired-recurrence', 'unknown'].includes(
          metadata.evidence,
        ) ||
        !Number.isInteger(metadata.interval) ||
        metadata.interval < 0 ||
        metadata.interval > 366 ||
        !Array.isArray(metadata.periods) ||
        !metadata.periods.every(
          (p, i) =>
            Number.isInteger(p) &&
            p >= 1 &&
            p <= 10 &&
            (!i || p === metadata.periods[i - 1]! + 1),
        )
      )
        fail();
    }
    if (
      parsed.length !== 1 ||
      parsed[0]!.warnings.length ||
      parsed[0]!.event.ics?.uid !== ics.uid ||
      parsed[0]!.event.id !== event.id
    )
      fail();
    // Registration links are weak: removing a confirmed class must make the
    // original ICS session visible again, without breaking future backups.
    if (
      ics.linkedEventIds !== undefined &&
      (!Array.isArray(ics.linkedEventIds) ||
        ics.linkedEventIds.some(
          (id) =>
            typeof id !== 'string' ||
            !id ||
            id.length > 2000 ||
            id === event.id,
        ))
    )
      fail();
    if (ics.userModified !== undefined && typeof ics.userModified !== 'boolean')
      fail();
    if (ics.overrides !== undefined) {
      if (!isObject(ics.overrides) || Object.keys(ics.overrides).length > 2000)
        fail();
      for (const [key, patch] of Object.entries(ics.overrides)) {
        if (!DateTime.fromISO(key).isValid || !isObject(patch)) fail();
        for (const name of [
          'title',
          'description',
          'location',
          'course',
        ] as const)
          if (patch[name] !== undefined && typeof patch[name] !== 'string')
            fail();
        for (const name of ['date', 'endDate'] as const)
          if (patch[name] !== undefined && !validDate(patch[name])) fail();
        for (const name of ['start', 'end'] as const)
          if (patch[name] !== undefined && !validClock(patch[name])) fail();
        if (patch.completedAt !== undefined && !validInstant(patch.completedAt))
          fail();
        if (
          patch.cancelled !== undefined &&
          typeof patch.cancelled !== 'boolean'
        )
          fail();
        if (patch.date && patch.endDate && patch.endDate < patch.date) fail();
        if (
          patch.endUnknown !== undefined &&
          typeof patch.endUnknown !== 'boolean'
        )
          fail();
        if (
          patch.priority !== undefined &&
          !['low', 'normal', 'high'].includes(patch.priority)
        )
          fail();
        if (
          patch.examType !== undefined &&
          !['midterm', 'final', 'quiz', 'presentation', 'other'].includes(
            patch.examType,
          )
        )
          fail();
        if (
          patch.start &&
          patch.end &&
          patch.date &&
          (!patch.endDate || patch.endDate === patch.date) &&
          event.kind !== 'deadline' &&
          !patch.endUnknown &&
          patch.start >= patch.end
        )
          fail();
      }
    }
  }
}
