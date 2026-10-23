import { LocalDatabase } from './local-db/database.ts';
import { ProfileRepository } from './local-db/repositories/profile.repository.ts';
import { PreferencesRepository } from './local-db/repositories/preferences.repository.ts';
import { AcademicRepository } from './local-db/repositories/academic.repository.ts';
import { RegistrationRepository } from './local-db/repositories/registration.repository.ts';
import { TimetableRepository } from './local-db/repositories/timetable.repository.ts';
import { GoalsRepository } from './local-db/repositories/goals.repository.ts';
import { ImportsRepository } from './local-db/repositories/imports.repository.ts';
import type { LocalEvent, LocalGoal, LocalProfile } from './local-db/types.ts';
import { StaticCatalogService } from './static-catalog.ts';
import { localImportPreview } from './uit-import.ts';
import {
  calculatePlan,
  emptyPlan,
  validatePlan,
  validatePreferences,
} from '../domain/academic/semester-plan.rules.ts';
import {
  validateSelection,
  selectionFromProfile,
  matchingPrograms,
  type AcademicRegistry,
  type ProfileSelection,
} from '../domain/academic/academic.rules.ts';
import { sectionOccurrences } from '../domain/timetable/timetable-core.ts';
import { validateNormalizedSource } from '../domain/timetable/normalized-import.ts';
import { annotateSections } from './section-groups.ts';
import {
  statistics,
  localDate,
  transitionDemoGoal,
  type Goal,
} from './goals.ts';
import { expandLocalCalendar, calendarSource } from './local-calendar.ts';
import { dateOnly } from '../domain/common/dates.ts';
import { occurs } from '../domain/calendar/calendar.rules.ts';
import {
  validateCurriculumSelection,
  type CurriculumSelectionInput,
} from '../domain/curricula/curriculum.rules.ts';
import { periodTimes, weekDates, weekMonday } from './weekly-events.ts';
import academicRegistryRaw from '../static-data/academic-registry.json';
import { teachingPlans } from './teaching-plans.ts';
import {
  applyTeaching,
  resolveTeaching,
  previousTeachingSelection,
} from '../domain/academic/teaching-plan.rules.ts';
const registry = academicRegistryRaw as AcademicRegistry;
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
function profileView(profile: LocalProfile, today: string) {
  const selection =
    profile.academicSelection ??
    selectionFromProfile(
      {
        majorId: profile.curriculumId,
        admissionYear:
          Number(profile.academicCohort) || Number(today.slice(0, 4)),
        specializationId: profile.specializationId ?? '',
        programId: profile.curriculumVersionId ?? '',
      },
      registry,
      today,
    );
  return {
    profile: profile.academicSelection
      ? { ...selection, version: 2 }
      : profile.curriculumId
        ? profile
        : null,
    selection,
    revision: profile.updatedAt,
    needsReconciliation: !!profile.curriculumId && !profile.academicSelection,
    verified: false,
  };
}
function planView(
  academic: Awaited<ReturnType<typeof AcademicRepository.getAcademicPlan>>,
) {
  return validatePlan({
    version: 1,
    semesterCount: academic.semesterCount ?? emptyPlan().semesterCount,
    target: academic.target ?? null,
    teaching: academic.teaching,
    attempts: academic.attempts,
  });
}
function formatGoal(goal: LocalGoal, today: string): Goal {
  const summary = statistics(goal, today);
  return {
    ...goal,
    statistics: {
      asOfDate: today,
      currentStreak: summary.streak,
      totalStudyDays: summary.total,
      remainingDays: summary.remaining,
    },
  };
}
function validateEvent(event: LocalEvent) {
  dateOnly(event.date);
  if (
    !event.id ||
    typeof event.title !== 'string' ||
    !event.title.trim() ||
    !clock.test(event.start) ||
    !clock.test(event.end) ||
    event.start >= event.end ||
    !['personal', 'study', 'meeting', 'class'].includes(event.category)
  )
    throw new Error('Tên, loại hoặc giờ sự kiện không hợp lệ.');
  if (event.weekdays?.some((d) => !Number.isInteger(d) || d < 1 || d > 7))
    throw new Error('Thứ lặp phải từ 1 đến 7.');
  if (
    event.weekdays?.length &&
    (!event.recurrenceEnd || event.recurrenceEnd < event.date)
  )
    throw new Error('Cần ngày kết thúc lặp hợp lệ.');
  if (event.recurrenceEnd) dateOnly(event.recurrenceEnd);
  return event;
}
export async function handleLocalApi(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<unknown> {
  const url = new URL(path, 'http://local.invalid');
  if (url.origin !== 'http://local.invalid')
    throw new Error('Chỉ hỗ trợ thao tác dữ liệu trên thiết bị.');
  const pathname = decodeURI(url.pathname),
    params = url.searchParams;
  if (pathname === '/users/me' && method === 'PATCH')
    return ProfileRepository.updateProfile(
      body as { displayName?: string; timezone?: string },
    );
  if (pathname === '/users/me/workspace') {
    const [preferences, academic] = await Promise.all([
      PreferencesRepository.getPreferences(),
      AcademicRepository.getAcademicPlan(),
    ]);
    const plan = planView(academic);
    return {
      previousTeachingSelection: previousTeachingSelection(
        teachingPlans,
        await ProfileRepository.getProfile(),
      ),
      revision: academic.revision ?? 0,
      plan,
      preferences,
      calculation: calculatePlan(plan),
    };
  }
  if (pathname === '/users/me/workspace/plan' && method === 'PUT') {
    const data = body as { plan: unknown; revision?: number };
    const plan = validatePlan(data.plan);
    const saved = await AcademicRepository.saveAcademicPlan(
      plan,
      data.revision,
    );
    return {
      revision: saved.revision,
      plan,
      preferences: await PreferencesRepository.getPreferences(),
      calculation: calculatePlan(plan),
    };
  }
  if (pathname === '/academic/teaching-plan' && method === 'PUT') {
    const input = body as {
      programId: string;
      specializationId: string;
      revision: number;
      confirmMerge?: boolean;
    };
    const stored = await AcademicRepository.getAcademicPlan();
    const current = planView(stored);
    if (
      (current.attempts.length ||
        stored.legacyRecords?.length ||
        current.target !== null) &&
      !input.confirmMerge
    )
      throw new Error(
        'Hãy xem trước và xác nhận giữ dữ liệu cũ, thêm gợi ý còn thiếu.',
      );
    const plan = applyTeaching(
      teachingPlans,
      current,
      input.programId,
      input.specializationId,
    );
    const saved = await AcademicRepository.saveAcademicPlan(
      plan,
      input.revision,
    );
    return {
      revision: saved.revision,
      plan,
      preferences: await PreferencesRepository.getPreferences(),
      calculation: calculatePlan(plan),
    };
  }
  if (pathname === '/users/me/workspace/preferences' && method === 'PUT') {
    const preferences = validatePreferences(
      (body as { preferences: unknown }).preferences,
    );
    await PreferencesRepository.updatePreferences(preferences);
    const academic = await AcademicRepository.getAcademicPlan(),
      plan = planView(academic);
    return {
      revision: academic.revision ?? 0,
      preferences,
      plan,
      calculation: calculatePlan(plan),
    };
  }
  if (pathname === '/users/me/personal-data' && method === 'DELETE') {
    await LocalDatabase.clearAll();
    return { ok: true };
  }
  if (pathname === '/academic/options') {
    const today = localDate(
      new Date(),
      (await ProfileRepository.getProfile()).timezone,
    );
    return {
      ...registry,
      today,
      timezone: 'Asia/Ho_Chi_Minh',
      admissionYears: Array.from(
        { length: Number(today.slice(0, 4)) - 2020 },
        (_, i) => 2021 + i,
      ),
    };
  }
  if (pathname === '/academic/profile') {
    const profile = await ProfileRepository.getProfile(),
      today = localDate(new Date(), profile.timezone);
    if (method === 'GET') return profileView(profile, today);
    if (method === 'PUT') {
      const data = body as ProfileSelection & { revision?: string };
      if (data.revision && data.revision !== profile.updatedAt)
        throw new Error('Hồ sơ đã thay đổi; tải lại trước khi lưu.');
      const program = validateSelection(
        data,
        registry,
        today,
        profile.academicSelection,
      );
      const selection: ProfileSelection = {
        universityId: data.universityId,
        majorId: data.majorId,
        admissionYear: data.admissionYear,
        trainingModeId: data.trainingModeId,
        specializationId: data.specializationId,
        programId: program?.id ?? '',
        currentSemesterId: data.currentSemesterId,
      };
      const saved = await ProfileRepository.updateProfile(
        {
          academicSelection: selection,
          curriculumId: selection.majorId,
          curriculumVersionId: selection.programId || null,
          academicCohort: String(selection.admissionYear),
          specializationId: selection.specializationId || null,
        },
        data.revision,
      );
      return profileView(saved, today);
    }
    if (method === 'DELETE')
      return profileView(
        await ProfileRepository.updateProfile({
          academicSelection: undefined,
          curriculumId: null,
          curriculumVersionId: null,
          academicCohort: null,
          specializationId: null,
        }),
        today,
      );
  }
  if (pathname === '/academic/records') {
    const plan = await AcademicRepository.getAcademicPlan();
    // Semester attempts are already counted in this plan. Never reinterpret them
    // as legacy server rows: that offers a second import of the same grades.
    return plan.legacyRecords ?? [];
  }
  if (pathname === '/academic/curriculum') {
    const academic = await AcademicRepository.getAcademicPlan();
    if (academic.teaching) {
      const { program, semesters } = resolveTeaching(
        teachingPlans,
        academic.teaching.programId,
        academic.teaching.specializationId,
      );
      const courses = [
        ...new Map(
          semesters.flatMap((s) =>
            s.entries
              .filter((e) => e.code && ['course', 'special'].includes(e.type))
              .map(
                (e) =>
                  [
                    e.code!,
                    {
                      code: e.code,
                      name: e.label,
                      credits: e.credits,
                      classifications: [],
                    },
                  ] as const,
              ),
          ),
        ).values(),
      ];
      return {
        program: { id: program.id, name: program.name, cohort: null },
        courses,
        state: 'reference-with-warnings',
      };
    }
    const profile = await ProfileRepository.getProfile(),
      selection = profile.academicSelection;
    if (profile.referenceSelection) {
      const raw = await StaticCatalogService.getCurriculum(
        profile.referenceSelection.curriculumId,
        profile.referenceSelection.specializationId,
      );
      if (raw)
        return {
          program: { id: raw.id },
          courses: raw.courses.map((c) => ({
            code: c.code,
            name: c.name,
            credits: c.credits,
            classifications: [],
          })),
          state: 'reference-only',
        };
    }
    if (!selection)
      return { program: null, courses: [], state: 'missing-profile' };
    const program = matchingPrograms(registry, selection).find(
      (p) => p.id === selection.programId,
    );
    return program
      ? {
          program,
          courses: StaticCatalogService.programCourses(program.id),
          state: program.specializationId ? 'available' : 'common-only',
        }
      : { program: null, courses: [], state: 'unavailable' };
  }
  if (pathname === '/academic/curriculum-selection') {
    if (method === 'GET') {
      const p = await ProfileRepository.getProfile();
      const raw = p.referenceSelection
        ? await StaticCatalogService.getRawCurriculum(
            p.referenceSelection.curriculumId,
          )
        : null;
      return {
        revision: p.referenceRevision ?? 0,
        selection: p.referenceSelection ?? null,
        assessment:
          raw && p.referenceSelection
            ? validateCurriculumSelection(raw, p.referenceSelection)
            : null,
      };
    }
    if (method === 'PUT') {
      const data = body as CurriculumSelectionInput & { revision: number };
      const raw = await StaticCatalogService.getRawCurriculum(data.versionId);
      if (!raw) throw new Error('Chương trình tham khảo không tồn tại.');
      const input: CurriculumSelectionInput = {
        versionId: data.versionId,
        specializationId: data.specializationId,
        pathwayId: data.pathwayId,
        seminarCourseCodes: data.seminarCourseCodes,
        allocations: data.allocations,
      };
      const assessment = validateCurriculumSelection(raw, input);
      const selection = { ...input, curriculumId: raw.curriculum_id };
      const defaultProfile = await ProfileRepository.getProfile();
      return LocalDatabase.transaction(['profile'], 'readwrite', async (tx) => {
        const p =
          (await tx.get<LocalProfile>('profile', 'current')) ?? defaultProfile;
        if ((p.referenceRevision ?? 0) !== data.revision)
          throw new Error(
            'Lựa chọn chương trình đã thay đổi ở tab khác. Tải lại trước khi lưu.',
          );
        const revision = (p.referenceRevision ?? 0) + 1;
        await tx.put('profile', {
          ...p,
          referenceSelection: selection,
          referenceRevision: revision,
          updatedAt: new Date().toISOString(),
        });
        return { revision, selection, assessment };
      });
    }
  }
  if (pathname === '/curricula') return StaticCatalogService.getCurriculaList();
  const curriculum = pathname.match(/^\/curricula\/([^/]+)$/);
  if (curriculum) {
    const value = await StaticCatalogService.getCurriculum(
      curriculum[1]!,
      params.get('specializationId') ?? params.get('specialization') ?? '',
    );
    if (!value) throw new Error('Không tìm thấy chương trình tham khảo.');
    return value;
  }
  if (pathname === '/courses/options') return StaticCatalogService.getOptions();
  if (pathname === '/courses')
    return StaticCatalogService.search({
      ...Object.fromEntries(params),
      page: Math.max(1, Number(params.get('page')) || 1),
      pageSize: Math.min(
        100,
        Math.max(1, Number(params.get('pageSize')) || 20),
      ),
    });
  const course = pathname.match(/^\/courses\/([^/]+)$/);
  if (course) {
    const value = StaticCatalogService.getCourse(course[1]!);
    if (!value) throw new Error('Không tìm thấy môn học.');
    return value;
  }
  if (pathname === '/events') {
    if (method === 'GET') {
      const from =
          params.get('from') ??
          localDate(
            new Date(),
            (await ProfileRepository.getProfile()).timezone,
          ),
        to = params.get('to') ?? from;
      return expandLocalCalendar(
        await TimetableRepository.getAllRawEvents(),
        from,
        to,
        await RegistrationRepository.getPlans(),
      );
    }
    if (method === 'POST')
      return TimetableRepository.saveEvent(
        validateEvent({
          ...(body as LocalEvent),
          id: crypto.randomUUID(),
          location: (body as LocalEvent).location ?? '',
        }),
      );
  }
  if (pathname === '/events/week' && method === 'POST') {
    const data = body as {
      weekStart: string;
      weekdays: number[];
      title: string;
      category: LocalEvent['category'];
      description?: string;
      startPeriod: number;
      endPeriod: number;
      requestId: string;
    };
    dateOnly(data.weekStart);
    if (
      weekMonday(data.weekStart) !== data.weekStart ||
      !Array.isArray(data.weekdays) ||
      !data.weekdays.length ||
      data.weekdays.length > 7 ||
      new Set(data.weekdays).size !== data.weekdays.length ||
      data.weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7) ||
      !data.requestId
    )
      throw new Error('Tuần hoặc các ngày được chọn không hợp lệ.');
    const times = periodTimes(data.startPeriod, data.endPeriod);
    return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
      const result = [];
      for (const day of weekDates(data.weekStart, data.weekdays)) {
        const id = `${data.requestId}-${day}`;
        const existing = await tx.get<LocalEvent>('events', id);
        const event =
          existing ??
          validateEvent({
            id,
            title: data.title,
            category: data.category,
            description: data.description,
            date: day,
            ...times,
            location: '',
            weekdays: [],
            recurrenceEnd: null,
            updatedAt: new Date().toISOString(),
          });
        if (!existing) await tx.put('events', event);
        result.push(event);
      }
      return { items: result, created: result.length };
    });
  }
  const exception = pathname.match(
    /^\/events\/([^/]+)\/exceptions\/(\d{4}-\d{2}-\d{2})$/,
  );
  if (exception) {
    const [, id, date] = exception;
    dateOnly(date!);
    return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
      const event = await tx.get<LocalEvent>('events', id!);
      if (!event) throw new Error('Không tìm thấy sự kiện.');
      const source = calendarSource(event);
      if (!occurs(source, date!))
        throw new Error('Ngày không thuộc chuỗi sự kiện.');
      const entries = (event.exceptions ?? []).filter((e) => e.date !== date);
      if (method === 'PUT') {
        const patch = body as {
          cancelled?: boolean;
          title?: string;
          start?: string;
          end?: string;
          location?: string;
        };
        if (patch.start || patch.end)
          validateEvent({
            ...event,
            start: patch.start ?? event.start,
            end: patch.end ?? event.end,
          });
        entries.push({ date: date!, ...patch });
      } else if (method !== 'DELETE')
        throw new Error('Thao tác ngoại lệ chưa hỗ trợ.');
      await tx.put('events', {
        ...event,
        exceptions: entries,
        updatedAt: new Date().toISOString(),
      });
      return { ok: true };
    });
  }
  const event = pathname.match(/^\/events\/([^/]+)$/);
  if (event) {
    const existing = await TimetableRepository.getEvent(event[1]!);
    if (!existing) throw new Error('Không tìm thấy sự kiện.');
    if (method === 'GET')
      return {
        ...existing,
        weekdays: existing.weekdays ?? [],
        exceptions: existing.exceptions ?? [],
      };
    if (method === 'PATCH')
      return LocalDatabase.transaction(['events'], 'readwrite', async (tx) => {
        const current = await tx.get<LocalEvent>('events', existing.id);
        if (!current) throw new Error('Sự kiện đã bị xóa ở tab khác.');
        const patch = body as Partial<LocalEvent>;
        if (patch.updatedAt && patch.updatedAt !== current.updatedAt)
          throw new Error('Sự kiện đã thay đổi; tải lại trước khi lưu.');
        const updated = validateEvent({
          ...current,
          ...patch,
          id: current.id,
          updatedAt: new Date().toISOString(),
        });
        await tx.put('events', updated);
        return updated;
      });
    if (method === 'DELETE') {
      if (existing.registrationPlanId || existing.registrationPlanIds?.length)
        throw new Error(
          'Hãy hủy một buổi hoặc quản lý nhóm đã xác nhận trước khi gỡ lịch.',
        );
      await TimetableRepository.deleteEvent(existing.id);
      return { ok: true };
    }
  }
  if (pathname === '/goals') {
    const today = localDate(
      new Date(),
      (await ProfileRepository.getProfile()).timezone,
    );
    if (method === 'GET')
      return (await GoalsRepository.getGoals()).map((g) =>
        formatGoal(g, today),
      );
    if (method === 'POST') {
      const data = body as LocalGoal;
      dateOnly(data.startDate);
      dateOnly(data.endDate);
      if (!data.title?.trim() || data.startDate > data.endDate)
        throw new Error('Tên hoặc khoảng ngày mục tiêu không hợp lệ.');
      const goal = await GoalsRepository.saveGoal({
        ...data,
        id: crypto.randomUUID(),
        status: 'active',
        entries: [],
        createdAt: new Date().toISOString(),
      });
      return formatGoal(goal, today);
    }
  }
  const checkin = pathname.match(
      /^\/goals\/([^/]+)\/checkins\/(\d{4}-\d{2}-\d{2})$/,
    ),
    journal = pathname.match(
      /^\/goals\/([^/]+)\/journal\/(\d{4}-\d{2}-\d{2})$/,
    );
  if (checkin || journal) {
    const [, id, day] = (checkin ?? journal)!;
    dateOnly(day!);
    const goal = await GoalsRepository.getGoal(id!);
    if (
      !goal ||
      day! < goal.startDate ||
      day! > goal.endDate ||
      day! >
        localDate(new Date(), (await ProfileRepository.getProfile()).timezone)
    )
      throw new Error('Ngày ghi nhận nằm ngoài khoảng học hoặc ở tương lai.');
    if (checkin) {
      if (goal.status !== 'active' && method === 'PUT')
        throw new Error('Cần mở lại mục tiêu để điểm danh.');
      await GoalsRepository.checkIn(id!, day!, method === 'PUT');
    } else {
      const patch = body as { note?: string; rating?: number | null };
      if (
        patch.note !== undefined &&
        (typeof patch.note !== 'string' || patch.note.length > 10000)
      )
        throw new Error('Ghi chú quá dài hoặc không hợp lệ.');
      if (
        patch.rating != null &&
        (!Number.isInteger(patch.rating) ||
          patch.rating < 1 ||
          patch.rating > 10)
      )
        throw new Error('Điểm tự đánh giá phải từ 1 đến 10.');
      await GoalsRepository.updateJournal(id!, day!, patch);
    }
    return { ok: true };
  }
  const goalMatch = pathname.match(/^\/goals\/([^/]+)$/);
  if (goalMatch) {
    const goal = await GoalsRepository.getGoal(goalMatch[1]!);
    if (!goal) throw new Error('Không tìm thấy mục tiêu.');
    if (method === 'DELETE') {
      await GoalsRepository.deleteGoal(goal.id);
      return { ok: true };
    }
    if (method === 'PATCH') {
      const data = body as Partial<LocalGoal>;
      let updated = { ...goal, ...data, id: goal.id, entries: goal.entries };
      if (data.status === 'completed' || data.status === 'active')
        updated = { ...updated, ...transitionDemoGoal(goal, data.status) };
      if (data.status === 'archived') updated.reminder = false;
      dateOnly(updated.startDate);
      dateOnly(updated.endDate);
      if (!updated.title.trim() || updated.startDate > updated.endDate)
        throw new Error('Mục tiêu không hợp lệ.');
      await GoalsRepository.saveGoal(updated);
    }
    return formatGoal(
      (await GoalsRepository.getGoal(goal.id))!,
      localDate(new Date(), (await ProfileRepository.getProfile()).timezone),
    );
  }
  if (pathname === '/timetable-imports/latest') {
    const item = await ImportsRepository.getLatestImport();
    return item ? { ...item, selectedCodes: [] } : null;
  }
  if (pathname === '/timetable-imports/normalized' && method === 'POST') {
    const data = body as { id?: string; fileName: string; sheets: unknown };
    const parsed = validateNormalizedSource(data.sheets);
    const saved = await ImportsRepository.saveImport({
      id: data.id ?? crypto.randomUUID(),
      fileName: data.fileName,
      sections: annotateSections(parsed.sections),
      localSource: parsed.sheets,
      importedAt: new Date().toISOString(),
    });
    return { ...saved, selectedCodes: [] };
  }
  const timetable = pathname.match(
    /^\/timetable-imports\/([^/]+)(?:\/(schedule|preview))?$/,
  );
  if (timetable) {
    const item = await ImportsRepository.getImport(timetable[1]!);
    if (!item) throw new Error('Không tìm thấy danh mục thời khóa biểu nguồn.');
    if (timetable[2] === 'preview')
      return localImportPreview(
        { ...item, selectedCodes: [] },
        (body as { codes: string[] }).codes,
      );
    if (timetable[2] === 'schedule') {
      const occurrences = item.sections.flatMap((s) =>
        sectionOccurrences(s).map((o) => ({
          ...o,
          id: `${item.id}:${o.code}:${o.date}:${o.meetingIndex}`,
        })),
      );
      if (occurrences.length > 50000)
        throw new Error('Danh mục vượt 50.000 buổi học.');
      return { occurrences };
    }
    return { ...item, selectedCodes: [] };
  }
  if (pathname === '/registration-plans' && method === 'GET')
    return RegistrationRepository.getPlans();
  if (pathname === '/registration-plans/preview' && method === 'POST')
    return RegistrationRepository.previewEvents(
      (body as { eventIds: string[] }).eventIds,
    );
  if (
    (pathname === '/registration-plans/imported' ||
      pathname === '/registration-plans') &&
    method === 'POST'
  ) {
    const data = body as {
      title: string;
      importId?: string;
      codes?: string[];
      eventIds?: string[];
    };
    return RegistrationRepository.savePlan({
      id: crypto.randomUUID(),
      title: data.title,
      name: data.title,
      source: data.importId ? 'imported' : 'events',
      importId: data.importId,
      selectedCodes: data.codes ?? data.eventIds ?? [],
      registeredCodes: [],
      confirmed: false,
    });
  }
  const importedPatch = pathname.match(
    /^\/registration-plans\/imported\/([^/]+)$/,
  );
  if (importedPatch && method === 'PATCH') {
    const plan = await RegistrationRepository.getPlan(importedPatch[1]!);
    if (!plan) throw new Error('Không tìm thấy phương án.');
    const data = body as {
      title: string;
      codes: string[];
      expectedRevision?: string;
    };
    return RegistrationRepository.savePlan({
      ...plan,
      title: data.title,
      name: data.title,
      selectedCodes: data.codes,
      updatedAt: data.expectedRevision ?? plan.updatedAt,
    });
  }
  const registration = pathname.match(
    /^\/registration-plans\/([^/]+)(?:\/(registered-sections|confirmation-impact|revoke-confirmation|occurrences))?$/,
  );
  if (registration) {
    const id = registration[1]!,
      action = registration[2];
    if (action === 'registered-sections' && method === 'POST') {
      const data = body as { codes: string[]; attested: boolean };
      return RegistrationRepository.confirmSections(
        id,
        data.codes,
        data.attested,
      );
    }
    if (action === 'confirmation-impact')
      return RegistrationRepository.impact(
        id,
        params.get('scope') === 'delete' ? 'delete' : 'revoke',
        params.get('groupId') ?? undefined,
      );
    if (action === 'revoke-confirmation' || method === 'DELETE')
      return RegistrationRepository.lifecycle(
        id,
        method === 'DELETE' ? 'delete' : 'revoke',
        body as Parameters<typeof RegistrationRepository.lifecycle>[2],
      );
    const plan = await RegistrationRepository.getPlan(id);
    if (!plan) throw new Error('Không tìm thấy phương án.');
    if (action === 'occurrences') {
      const source = plan.importId
        ? await ImportsRepository.getImport(plan.importId)
        : null;
      if (!source) throw new Error('Phương án thiếu danh mục nguồn.');
      return {
        occurrences: localImportPreview(
          { ...source, selectedCodes: [] },
          plan.selectedCodes,
        ).occurrences,
      };
    }
    if (method === 'PATCH') {
      if ((body as { confirmed: boolean }).confirmed)
        return RegistrationRepository.confirmEvents(id);
      throw new Error('Hãy dùng quản lý xác nhận để chọn giữ hoặc gỡ lịch.');
    }
    return plan;
  }
  throw new Error(`Thao tác chưa được hỗ trợ trên thiết bị: ${method} ${path}`);
}
