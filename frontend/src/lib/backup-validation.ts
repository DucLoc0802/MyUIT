import type { BackupPayload } from './backup.ts';
import { isStudyTask, isPersonalStudyNote } from '../domain/study/study.ts';
import { validateCalendarExtensions } from '../domain/calendar/calendar-validation.ts';
import {
  emptyPlan,
  validatePlan,
} from '../domain/academic/semester-plan.rules.ts';
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
function fail(message: string): never {
  throw new Error(message);
}
const date = (v: unknown) =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const clock = (v: unknown): v is string =>
  typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
function inspect(value: unknown, depth = 0): void {
  if (depth > 35) fail('Cấu trúc sao lưu quá sâu.');
  if (Array.isArray(value)) {
    if (value.length > 100000) fail('Bản sao lưu có quá nhiều bản ghi.');
    value.forEach((v) => inspect(v, depth + 1));
  } else if (object(value))
    for (const [key, v] of Object.entries(value)) {
      if (
        [
          '__proto__',
          'constructor',
          'prototype',
          'password',
          'passwordHash',
          'csrfToken',
          'sessionToken',
          'accessToken',
        ].includes(key)
      )
        fail('Bản sao lưu chứa trường không an toàn hoặc thông tin đăng nhập.');
      inspect(v, depth + 1);
    }
}
function records(v: unknown, name: string): Record<string, unknown>[] {
  if (
    !Array.isArray(v) ||
    v.some(
      (item) =>
        !object(item) ||
        typeof item.id !== 'string' ||
        !item.id ||
        item.id.length > 2000,
    )
  )
    fail(`Kho ${name} có bản ghi hoặc mã định danh không hợp lệ.`);
  const rows = v as Record<string, unknown>[];
  if (new Set(rows.map((r) => r.id)).size !== rows.length)
    fail(`Kho ${name} có mã định danh trùng.`);
  return rows;
}
export function validateBackupPayload(value: unknown): BackupPayload {
  inspect(value);
  if (
    !object(value) ||
    value.format !== 'MYUIT_LOCAL_BACKUP' ||
    (value.schemaVersion !== 1 && value.schemaVersion !== 2) ||
    !object(value.data)
  )
    fail(
      'Định dạng hoặc phiên bản sao lưu chưa được hỗ trợ. Dữ liệu hiện tại chưa bị thay đổi.',
    );
  const payload = structuredClone(value) as unknown as BackupPayload;
  const data = payload.data;
  if ((value.schemaVersion === 2 || data.studyTasks !== undefined) && !records(data.studyTasks, 'studyTasks').every(isStudyTask))
    fail('Công việc trong bản sao lưu không hợp lệ.');
  if ((value.schemaVersion === 2 || data.studyNotes !== undefined) && !records(data.studyNotes, 'studyNotes').every(isPersonalStudyNote))
    fail('Ghi chú cá nhân trong bản sao lưu không hợp lệ.');
  if (
    !object(data.profile) ||
    data.profile.id !== 'current' ||
    typeof data.profile.displayName !== 'string' ||
    typeof data.profile.timezone !== 'string'
  )
    fail('Hồ sơ trong bản sao lưu không hợp lệ.');
  try {
    new Intl.DateTimeFormat('en', { timeZone: data.profile.timezone });
  } catch {
    fail('Múi giờ trong bản sao lưu không hợp lệ.');
  }
  if (
    !object(data.preferences) ||
    data.preferences.id !== 'settings' ||
    !['light', 'dark', 'system'].includes(data.preferences.appearance)
  )
    fail('Tùy chọn trong bản sao lưu không hợp lệ.');
  for (const key of [
    'reducedMotion',
    'sidebarCollapsed',
    'eveningSlotsVisible',
    'autoSplitCredits',
    'deadlineReminder',
  ] as const)
    if (
      data.preferences[key] !== undefined &&
      typeof data.preferences[key] !== 'boolean'
    )
      fail('Tùy chọn trong bản sao lưu không hợp lệ.');
  if (!object(data.academicPlan) || data.academicPlan.id !== 'default')
    fail('Kế hoạch học tập trong bản sao lưu không hợp lệ.');
  const defaults = emptyPlan();
  validatePlan({
    version: 1,
    semesterCount: data.academicPlan.semesterCount ?? defaults.semesterCount,
    target: data.academicPlan.target ?? defaults.target,
    attempts: data.academicPlan.attempts,
    teaching: data.academicPlan.teaching,
  });
  if (
    data.academicPlan.legacyRecords !== undefined &&
    records(data.academicPlan.legacyRecords, 'legacyRecords').some(
      (r) =>
        ['courseCode', 'courseName', 'credits', 'semester'].some(
          (k) => typeof r[k] !== 'string',
        ) ||
        (r.grade !== null && typeof r.grade !== 'string'),
    )
  )
    fail('Bản ghi điểm gốc không hợp lệ.');
  const imports = records(data.timetableImports, 'timetableImports');
  const plans = records(data.registrationPlans, 'registrationPlans');
  const events = records(data.events, 'events');
  const goals = records(data.goals, 'goals');
  const catalogs = new Map<string, Set<string>>();
  for (const catalog of imports) {
    if (catalog.kind !== undefined && catalog.kind !== 'ics') fail('Loại nguồn lịch không hợp lệ.');
    if (catalog.kind === 'ics' && (!Array.isArray(catalog.sections) || catalog.sections.length || typeof catalog.importedAt !== 'string' || !Number.isFinite(Date.parse(catalog.importedAt)) || catalog.warnings !== undefined && (!Array.isArray(catalog.warnings) || catalog.warnings.some((w) => typeof w !== 'string')))) fail('Nguồn ICS trong sao lưu không hợp lệ.');
    if (
      typeof catalog.fileName !== 'string' ||
      !Array.isArray(catalog.sections) ||
      catalog.sections.length > 12000
    )
      fail('Danh mục thời khóa biểu không hợp lệ.');
    const sections = catalog.sections as Record<string, unknown>[];
    if (
      sections.some(
        (s) =>
          !object(s) ||
          typeof s.code !== 'string' ||
          typeof s.courseCode !== 'string' ||
          typeof s.name !== 'string' ||
          !Array.isArray(s.meetings) ||
          !Array.isArray(s.issues),
      )
    )
      fail('Thiếu thông tin lớp trong danh mục.');
    const codes = new Set(sections.map((s) => String(s.code)));
    if (codes.size !== sections.length) fail('Danh mục có mã lớp trùng.');
    for (const section of sections) {
      if (
        !date(section.startDate) ||
        !date(section.endDate) ||
        String(section.startDate) > String(section.endDate) ||
        !Number.isInteger(section.weekInterval) ||
        Number(section.weekInterval) < 1 ||
        Number(section.weekInterval) > 52 ||
        !['fixed', 'lecturer_arranged', 'unscheduled', 'needs_review'].includes(
          String(section.scheduleStatus),
        )
      )
        fail('Ngày hoặc trạng thái lớp trong danh mục không hợp lệ.');
      for (const meeting of section.meetings as unknown[]) {
        if (
          !object(meeting) ||
          !Number.isInteger(meeting.weekday) ||
          Number(meeting.weekday) < 1 ||
          Number(meeting.weekday) > 7 ||
          !clock(meeting.start) ||
          !clock(meeting.end) ||
          meeting.start >= meeting.end ||
          !Array.isArray(meeting.periods) ||
          meeting.periods.some(
            (p) => !Number.isInteger(p) || p < 1 || p > 16,
          ) ||
          typeof meeting.location !== 'string'
        )
          fail('Buổi học trong danh mục không hợp lệ.');
      }
    }
    catalogs.set(String(catalog.id), codes);
  }
  const planIds = new Set(plans.map((p) => String(p.id)));
  const eventIds = new Set(events.map((e) => String(e.id)));
  for (const plan of plans) {
    const codes = plan.selectedCodes;
    if (
      !Array.isArray(codes) ||
      !codes.length ||
      codes.length > 50 ||
      codes.some((c) => typeof c !== 'string') ||
      new Set(codes).size !== codes.length
    )
      fail('Danh sách lớp trong phương án không hợp lệ.');
    if (plan.importId) {
      const catalog = catalogs.get(String(plan.importId));
      if (!catalog || codes.some((c) => !catalog.has(c)))
        fail('Phương án tham chiếu danh mục hoặc lớp không tồn tại.');
    } else {
      // Explicitly removed manual events may leave unconfirmed plan snapshots
      // for historical display. Those are not live event references.
      const snapshots = Array.isArray(plan.sections) ? plan.sections : [];
      if (
        codes.some(
          (c) =>
            !eventIds.has(c) &&
            (!Array.isArray(plan.registeredCodes) ||
              plan.registeredCodes.includes(c) ||
              !snapshots.some(
                (s) =>
                  object(s) &&
                  s.id === c &&
                  typeof s.title === 'string' &&
                  date(s.date) &&
                  clock(s.start) &&
                  clock(s.end) &&
                  s.start < s.end,
              )),
        )
      )
        fail(
          'Phương án lịch cá nhân thiếu sự kiện hoặc bản chụp lịch sử hợp lệ.',
        );
    }
    if (
      plan.registeredCodes !== undefined &&
      (!Array.isArray(plan.registeredCodes) ||
        new Set(plan.registeredCodes).size !== plan.registeredCodes.length ||
        plan.registeredCodes.some((c) => !codes.includes(c)))
    )
      fail('Lớp đã xác nhận không thuộc phương án.');
  }
  for (const event of events) {
    if (
      !['personal', 'study', 'meeting', 'class', 'academic'].includes(
        String(event.category),
      )
    )
      fail('Loại sự kiện không hợp lệ.');
    if (
      typeof event.title !== 'string' ||
      !date(event.date) ||
      typeof event.start !== 'string' ||
      typeof event.end !== 'string' ||
      !(event.ics || event.schemaVersion === 2 ? /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/ : /^([01]\d|2[0-3]):[0-5]\d$/).test(event.start) ||
      !(event.ics || event.schemaVersion === 2 ? /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/ : /^([01]\d|2[0-3]):[0-5]\d$/).test(event.end) ||
      ((!event.kind && !event.ics) || (!event.endUnknown && event.kind !== 'deadline' && !event.ics && (!event.endDate || event.endDate === event.date))) && event.start >= event.end
    )
      fail('Ngày hoặc giờ sự kiện trong sao lưu không hợp lệ.');
    validateCalendarExtensions(event as unknown as import('../local-db/types.ts').LocalEvent, data.timetableImports);
    if (
      event.registrationPlanId &&
      !planIds.has(String(event.registrationPlanId))
    )
      fail('Sự kiện tham chiếu phương án không tồn tại.');
    if (
      event.registrationPlanIds !== undefined &&
      (!Array.isArray(event.registrationPlanIds) ||
        event.registrationPlanIds.some((id) => !planIds.has(String(id))))
    )
      fail('Liên kết xác nhận trong sao lưu không hợp lệ.');
    if (
      event.weekdays !== undefined &&
      (!Array.isArray(event.weekdays) ||
        event.weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7))
    )
      fail('Thứ lặp của sự kiện không hợp lệ.');
    if (
      event.recurrenceEnd &&
      (!date(event.recurrenceEnd) ||
        String(event.recurrenceEnd) < String(event.date))
    )
      fail('Ngày kết thúc lặp không hợp lệ.');
    if (
      event.exceptions !== undefined &&
      (!Array.isArray(event.exceptions) ||
        event.exceptions.some((e) => !object(e) || !date(e.date)))
    )
      fail('Ngoại lệ lịch không hợp lệ.');
    for (const exception of (event.exceptions ?? []) as Record<
      string,
      unknown
    >[]) {
      if (
        (exception.start !== undefined && !clock(exception.start)) ||
        (exception.end !== undefined && !clock(exception.end)) ||
        String(exception.start ?? event.start) >=
          String(exception.end ?? event.end) ||
        (exception.cancelled !== undefined &&
          typeof exception.cancelled !== 'boolean')
      )
        fail('Giờ ngoại lệ lịch không hợp lệ.');
    }
  }
  for (const goal of goals) {
    if (
      typeof goal.title !== 'string' ||
      !['active', 'completed', 'archived'].includes(String(goal.status)) ||
      !date(goal.startDate) ||
      !date(goal.endDate) ||
      String(goal.startDate) > String(goal.endDate) ||
      !Array.isArray(goal.entries)
    )
      fail('Mục tiêu trong sao lưu không hợp lệ.');
    const entries = goal.entries as Record<string, unknown>[];
    if (new Set(entries.map((e) => e.date)).size !== entries.length)
      fail('Mục tiêu có ngày ghi nhận trùng.');
    for (const entry of entries) {
      if (
        !object(entry) ||
        !date(entry.date) ||
        (entry.checkedIn !== undefined &&
          typeof entry.checkedIn !== 'boolean') ||
        (entry.note !== undefined && typeof entry.note !== 'string') ||
        (entry.rating != null &&
          (typeof entry.rating !== 'number' ||
            !Number.isInteger(entry.rating) ||
            entry.rating < 1 ||
            entry.rating > 10))
      )
        fail('Ghi chú hoặc điểm tự đánh giá không hợp lệ.');
      // Version-1 backups once used `studied`; preserve that explicit check-in.
      entry.checkedIn ??= entry.studied === true;
      entry.note ??= '';
      entry.rating ??= null;
    }
  }
  return payload;
}
