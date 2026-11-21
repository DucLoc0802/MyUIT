import { LocalDatabase, type LocalTransaction } from '../database.ts';
import type {
  LocalRegistrationPlan,
  LocalTimetableImport,
  LocalEvent,
} from '../types.ts';
import { annotateSections, selectionValidation } from '../../domain/timetable/section-groups.ts';
import { localImportPreview } from '../../domain/timetable/uit-import.ts';
import { confirmationGroups } from '../../domain/registration-plans/lifecycle.rules.ts';
import type {
  ConfirmationImpact,
  LifecycleResult,
} from '../../domain/registration-plans/registration-lifecycle.ts';
import { expandLocalCalendar } from '../../domain/calendar/local-calendar.ts';
const stores = ['registration_plans', 'timetable_imports', 'events'] as const;
const codesFor = (p: LocalRegistrationPlan) =>
  p.selectedCodes ??
  p.sections?.flatMap((s) => (s.code ? [s.code] : s.id ? [s.id] : [])) ??
  [];
const registeredFor = (p: LocalRegistrationPlan) =>
  p.registeredCodes ??
  (p.confirmed || p.status === 'confirmed' ? codesFor(p) : []);
const groupId = (importId: string, key: string) => `${importId}:${key}`;
function manualPreview(
  events: LocalEvent[],
  ids: string[],
  imports: LocalTimetableImport[],
) {
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 50 ||
    new Set(ids).size !== ids.length
  )
    throw new Error('Cần chọn từ 1 đến 50 lớp khác nhau trong lịch.');
  const selected = ids.map((id) => {
    const event = events.find((e) => e.id === id && e.category === 'class');
    if (!event)
      throw new Error(
        'Không tìm thấy lớp nguồn trong lịch; dữ liệu được giữ nguyên.',
      );
    return event;
  });
  const issues = [
    ...new Set(
      selected.flatMap((e) =>
        e.importedClass?.importId ? [e.importedClass.importId] : [],
      ),
    ),
  ].flatMap((id) => {
    const source = imports.find((i) => i.id === id);
    if (!source) throw new Error('Lớp thiếu danh mục thời khóa biểu nguồn.');
    return selectionValidation(source.sections, [
      ...new Set(
        selected
          .filter((e) => e.importedClass?.importId === id)
          .map((e) => e.importedClass!.code),
      ),
    ]).issues;
  });
  const from = selected.map((e) => e.date).sort()[0]!,
    to = selected
      .map((e) => e.recurrenceEnd ?? e.date)
      .sort()
      .at(-1)!;
  const result = expandLocalCalendar(selected, from, to);
  const conflicts = result.conflicts.map((c) => ({
    ...c,
    date: result.items.find((e) => e.id === c.first)!.date,
  }));
  return {
    occurrences: result.items,
    conflicts,
    valid: !issues.length && !conflicts.length,
    sectionValidation: { valid: !issues.length, issues },
  };
}
function reconstruct(
  plan: LocalRegistrationPlan,
  imported: LocalTimetableImport | null,
  events: LocalEvent[] = [],
): LocalRegistrationPlan {
  const selected = codesFor(plan),
    registered = registeredFor(plan);
  if (!selected.length)
    throw new Error(
      'Phương án đã lưu thiếu danh sách lớp. Dữ liệu được giữ nguyên; hãy xuất sao lưu để kiểm tra.',
    );
  if (
    new Set(selected).size !== selected.length ||
    registered.some((c) => !selected.includes(c))
  )
    throw new Error(
      'Phương án có mã lớp trùng hoặc liên kết xác nhận không hợp lệ. Hãy xuất bản sao lưu để kiểm tra.',
    );
  const title = plan.title ?? plan.name ?? 'Phương án đăng ký';
  if (!plan.importId) {
    const sections = selected.map((id) => {
      const event = events.find((e) => e.id === id);
      if (event && event.category !== 'class')
        throw new Error('Phương án chỉ được tham chiếu lớp học.');
      const snapshot = plan.sections?.find((s) => s.id === id);
      if (!event && !snapshot)
        throw new Error(
          'Phương án thiếu sự kiện nguồn; dữ liệu được giữ nguyên.',
        );
      return event
        ? {
            id,
            title: event.title,
            date: event.date,
            start: event.start,
            end: event.end,
            location: event.location,
          }
        : snapshot!;
    });
    const linked = events.filter(
      (e) =>
        e.registrationPlanIds?.includes(plan.id) ||
        e.registrationPlanId === plan.id,
    );
    return {
      ...plan,
      title,
      name: title,
      selectedCodes: selected,
      registeredCodes: registered,
      confirmed: registered.length > 0,
      status: registered.length ? 'confirmed' : 'draft',
      sections,
      confirmationSummary: {
        confirmedGroups: registered.length ? 1 : 0,
        calendarSeries: linked.length,
        groups: registered.length
          ? [
              {
                id: `manual:${plan.id}`,
                importId: '',
                parentClassCode: '',
                codes: registered,
                active: true,
                calendarSeries: linked.length,
                missingSeries: Math.max(0, registered.length - linked.length),
              },
            ]
          : [],
      },
    };
  }
  if (!imported)
    throw new Error(
      'Phương án thiếu danh mục thời khóa biểu nguồn. Dữ liệu được giữ nguyên; hãy khôi phục bản sao lưu có danh mục.',
    );
  const catalog = annotateSections(imported.sections),
    index = new Map(catalog.map((s) => [s.code, s]));
  const sections = selected.map((code) => {
    const section = index.get(code);
    if (!section)
      throw new Error(
        `Không tìm thấy lớp ${code} trong danh mục nguồn. Dữ liệu chưa bị thay đổi.`,
      );
    return {
      code,
      title: `${code} · ${section.name}`,
      registered: registered.includes(code),
    };
  });
  const groups = confirmationGroups(catalog, registered).map((group) => {
    const actual = events
      .filter(
        (e) =>
          e.registrationPlanIds?.includes(plan.id) ||
          e.registrationPlanId === plan.id,
      )
      .filter((e) => group.codes.includes(e.importedClass?.code ?? ''));
    const expected = localImportPreview(
      { ...imported, selectedCodes: [] },
      group.codes,
    ).occurrences.length;
    return {
      id: groupId(imported.id, group.key),
      importId: imported.id,
      parentClassCode: group.parentClassCode,
      codes: group.codes,
      active: true,
      calendarSeries: actual.length,
      missingSeries: Math.max(0, expected - actual.length),
    };
  });
  return {
    ...plan,
    title,
    name: title,
    source: 'imported',
    selectedCodes: selected,
    registeredCodes: registered,
    sections,
    confirmed: registered.length > 0,
    status: registered.length ? 'confirmed' : 'draft',
    confirmationSummary: {
      confirmedGroups: groups.length,
      calendarSeries: groups.reduce((n, g) => n + g.calendarSeries, 0),
      groups,
    },
  };
}
async function state(tx: LocalTransaction, id: string) {
  const raw = await tx.get<LocalRegistrationPlan>('registration_plans', id);
  if (!raw) throw new Error('Không tìm thấy phương án đăng ký.');
  const imported = raw.importId
    ? await tx.get<LocalTimetableImport>('timetable_imports', raw.importId)
    : null;
  const events = await tx.all<LocalEvent>('events');
  return { plan: reconstruct(raw, imported, events), imported, events };
}
export class RegistrationRepository {
  static previewEvents(ids: string[]) {
    return LocalDatabase.transaction([...stores], 'readonly', async (tx) =>
      manualPreview(
        await tx.all('events'),
        ids,
        await tx.all('timetable_imports'),
      ),
    );
  }
  static confirmEvents(id: string) {
    return LocalDatabase.transaction([...stores], 'readwrite', async (tx) => {
      const { plan, events } = await state(tx, id);
      if (plan.importId)
        throw new Error('Phương án nhập tệp cần xác nhận theo nhóm lớp.');
      const preview = manualPreview(
        events,
        plan.selectedCodes,
        await tx.all('timetable_imports'),
      );
      if (!preview.valid)
        throw new Error('Các lớp còn trùng giờ hoặc nhóm LT/TH chưa hợp lệ.');
      for (const event of events.filter((e) =>
        plan.selectedCodes.includes(e.id),
      )) {
        const owners = [
          ...new Set([
            ...(event.registrationPlanIds ?? []),
            ...(event.registrationPlanId ? [event.registrationPlanId] : []),
            id,
          ]),
        ];
        Object.assign(event, {
          registrationPlanIds: owners,
          registrationPlanId: owners[0],
          updatedAt: new Date().toISOString(),
        });
        await tx.put('events', event);
      }
      const updated = reconstruct(
        {
          ...plan,
          registeredCodes: plan.selectedCodes,
          confirmed: true,
          updatedAt: new Date().toISOString(),
        },
        null,
        events,
      );
      await tx.put('registration_plans', updated);
      return updated;
    });
  }
  static getPlans() {
    return LocalDatabase.transaction([...stores], 'readonly', async (tx) => {
      const plans = await tx.all<LocalRegistrationPlan>('registration_plans'),
        imports = await tx.all<LocalTimetableImport>('timetable_imports'),
        events = await tx.all<LocalEvent>('events');
      return plans
        .map((p) =>
          reconstruct(
            p,
            imports.find((i) => i.id === p.importId) ?? null,
            events,
          ),
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }
  static getPlan(id: string) {
    return LocalDatabase.transaction([...stores], 'readonly', async (tx) => {
      if (!(await tx.get('registration_plans', id))) return null;
      return (await state(tx, id)).plan;
    });
  }
  static savePlan(
    plan: Omit<LocalRegistrationPlan, 'createdAt' | 'updatedAt'> & {
      createdAt?: string;
      updatedAt?: string;
    },
  ) {
    return LocalDatabase.transaction([...stores], 'readwrite', async (tx) => {
      const existing = await tx.get<LocalRegistrationPlan>(
        'registration_plans',
        plan.id,
      );
      if (existing && plan.updatedAt && existing.updatedAt !== plan.updatedAt)
        throw new Error(
          'Phương án đã thay đổi ở tab khác. Mở lại trước khi lưu.',
        );
      if (
        !Array.isArray(plan.selectedCodes) ||
        !plan.selectedCodes.length ||
        plan.selectedCodes.length > (plan.importId ? 30 : 50)
      )
        throw new Error('Không thể lưu phương án rỗng hoặc vượt giới hạn lớp.');
      if (
        existing &&
        registeredFor(existing).length &&
        JSON.stringify(codesFor(existing)) !==
          JSON.stringify(plan.selectedCodes)
      )
        throw new Error('Hãy tạo bản sao để sửa phương án đã xác nhận.');
      const imported = plan.importId
        ? await tx.get<LocalTimetableImport>('timetable_imports', plan.importId)
        : null;
      const events = await tx.all<LocalEvent>('events');
      const now = new Date().toISOString();
      const complete = reconstruct(
        {
          ...plan,
          createdAt: existing?.createdAt ?? plan.createdAt ?? now,
          updatedAt: now,
        },
        imported,
        events,
      );
      await tx.put('registration_plans', complete);
      return complete;
    });
  }
  static confirmSections(id: string, codes: string[], attested: boolean) {
    return LocalDatabase.transaction([...stores], 'readwrite', async (tx) => {
      const { plan, imported, events } = await state(tx, id);
      if (
        !attested ||
        !imported ||
        !Array.isArray(codes) ||
        !codes.length ||
        codes.length > 30 ||
        new Set(codes).size !== codes.length ||
        codes.some((c) => !plan.selectedCodes.includes(c)) ||
        registeredFor(plan).some((c) => !codes.includes(c))
      )
        throw new Error(
          'Cần xác nhận rõ các lớp hợp lệ thuộc phương án đã lưu.',
        );
      const validation = selectionValidation(imported.sections, codes);
      if (
        !validation.valid ||
        imported.sections.some(
          (s) => codes.includes(s.code) && s.scheduleStatus === 'needs_review',
        )
      )
        throw new Error('Nhóm LT/TH chưa hợp lệ hoặc lịch cần kiểm tra.');
      const preview = localImportPreview(
        { ...imported, selectedCodes: [] },
        codes,
      );
      if (preview.conflicts.length)
        throw new Error('Các lớp đã chọn còn trùng giờ.');
      let createdEvents = 0;
      const catalog = annotateSections(imported.sections);
      for (const occurrence of preview.occurrences) {
        const existing = events.find((e) => e.id === occurrence.id);
        if (
          existing &&
          (!existing.importedClass ||
            existing.importedClass.code !== occurrence.code)
        )
          throw new Error(
            'Mã sự kiện trùng với dữ liệu cá nhân; chưa thay đổi dữ liệu.',
          );
        const section = catalog.find((s) => s.code === occurrence.code)!;
        const owners = [
          ...new Set([
            ...(existing?.registrationPlanIds ?? []),
            ...(existing?.registrationPlanId
              ? [existing.registrationPlanId]
              : []),
            plan.id,
          ]),
        ];
        const event: LocalEvent = existing
          ? {
              ...existing,
              registrationPlanIds: owners,
              registrationPlanId: owners[0],
            }
          : {
              id: occurrence.id,
              title: `${section.code} · ${section.name}`.slice(0, 120),
              category: 'class',
              date: occurrence.date,
              start: occurrence.start,
              end: occurrence.end,
              location: occurrence.location,
              timezone: 'Asia/Ho_Chi_Minh',
              registrationPlanId: plan.id,
              registrationPlanIds: owners,
              updatedAt: new Date().toISOString(),
              importedClass: {
                importId: imported.id,
                code: section.code,
                courseCode: section.courseCode,
                name: section.name,
                component: section.component,
                parentClassCode: section.parentClassCode,
                format: section.format,
                lecturer: section.lecturer,
                periods:
                  section.meetings[occurrence.meetingIndex ?? 0]!.periods,
                start: occurrence.start,
                end: occurrence.end,
                sourceDate: occurrence.date,
                startDate: section.startDate,
                endDate: section.endDate,
              },
            };
        await tx.put('events', event);
        if (!existing) {
          events.push(event);
          createdEvents++;
        } else Object.assign(existing, event);
      }
      const updated = reconstruct(
        {
          ...plan,
          registeredCodes: codes,
          confirmed: true,
          confirmedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        imported,
        events,
      );
      await tx.put('registration_plans', updated);
      return { ...updated, createdEvents };
    });
  }
  static impact(
    id: string,
    scope: 'revoke' | 'delete',
    selectedGroup?: string,
  ) {
    return LocalDatabase.transaction([...stores], 'readonly', async (tx) =>
      this.impactIn(tx, id, scope, selectedGroup),
    );
  }
  private static async impactIn(
    tx: LocalTransaction,
    id: string,
    scope: 'revoke' | 'delete',
    selectedGroup?: string,
  ): Promise<ConfirmationImpact> {
    const { plan, events } = await state(tx, id);
    const groups = (plan.confirmationSummary?.groups ?? []).filter(
      (g) => !selectedGroup || g.id === selectedGroup,
    );
    if (selectedGroup && !groups.length)
      throw new Error('Nhóm xác nhận không còn tồn tại. Tải lại phương án.');
    const codes = groups.flatMap((g) => g.codes);
    const linked = events.filter(
      (e) =>
        (e.registrationPlanIds?.includes(id) || e.registrationPlanId === id) &&
        (!selectedGroup || codes.includes(e.importedClass?.code ?? e.id)),
    );
    const shared = linked.filter((e) =>
      (e.registrationPlanIds ?? [e.registrationPlanId]).some(
        (owner) => owner && owner !== id,
      ),
    );
    return {
      planId: id,
      planTitle: plan.title ?? plan.name ?? '',
      scope,
      groupId: selectedGroup ?? null,
      confirmedGroups: groups.length,
      calendarSeries: linked.length,
      removableSeries: linked.length - shared.length,
      sharedSeries: shared.length,
      revision: JSON.stringify([
        plan.updatedAt,
        plan.registeredCodes,
        linked.map((e) => [e.id, e.updatedAt, e.registrationPlanIds]),
      ]),
      requiresChoice: linked.length > 0,
      groups,
      sections: (plan.sections ?? [])
        .filter((s) => !selectedGroup || codes.includes(s.code ?? ''))
        .map((s) => ({ code: s.code ?? s.id ?? '', title: s.title })),
    };
  }
  static lifecycle(
    id: string,
    scope: 'revoke' | 'delete',
    options: {
      groupId?: string;
      calendarAction?: 'keep' | 'remove';
      acknowledged?: boolean;
      expectedRevision?: string;
    },
  ): Promise<LifecycleResult> {
    return LocalDatabase.transaction([...stores], 'readwrite', async (tx) => {
      const impact = await this.impactIn(tx, id, scope, options.groupId);
      if (
        !options.acknowledged ||
        (impact.requiresChoice &&
          !['keep', 'remove'].includes(options.calendarAction ?? ''))
      )
        throw new Error('Cần chọn giữ hoặc gỡ lịch và xác nhận thao tác.');
      if (
        options.expectedRevision &&
        options.expectedRevision !== impact.revision
      )
        throw new Error(
          'Dữ liệu đã thay đổi. Đóng hộp thoại và tải lại ảnh hưởng trước khi thực hiện.',
        );
      const { plan, imported, events } = await state(tx, id);
      const removedCodes = options.groupId
        ? impact.groups.flatMap((g) => g.codes)
        : registeredFor(plan);
      let removed = 0,
        kept = 0;
      for (const event of events) {
        const owners =
          event.registrationPlanIds ??
          (event.registrationPlanId ? [event.registrationPlanId] : []);
        if (
          !owners.includes(id) ||
          (options.groupId &&
            !removedCodes.includes(event.importedClass?.code ?? event.id))
        )
          continue;
        const remaining = owners.filter((owner) => owner !== id);
        if (options.calendarAction === 'remove' && !remaining.length) {
          await tx.delete('events', event.id);
          removed++;
        } else {
          await tx.put('events', {
            ...event,
            registrationPlanIds: remaining,
            registrationPlanId: remaining[0] ?? null,
          });
          kept++;
        }
      }
      if (scope === 'delete') await tx.delete('registration_plans', id);
      else
        await tx.put(
          'registration_plans',
          reconstruct(
            {
              ...plan,
              registeredCodes: registeredFor(plan).filter(
                (c) => !removedCodes.includes(c),
              ),
              updatedAt: new Date().toISOString(),
            },
            imported,
            events,
          ),
        );
      return {
        planDeleted: scope === 'delete',
        revokedGroups: impact.groups.length,
        removedCalendarSeries: removed,
        keptCalendarSeries: kept,
        sharedCalendarSeries: impact.sharedSeries,
      };
    });
  }
  static deletePlan(id: string, removeLinkedEvents = false) {
    return this.lifecycle(id, 'delete', {
      calendarAction: removeLinkedEvents ? 'remove' : 'keep',
      acknowledged: true,
    });
  }
  static async bulkDeletePlans(ids: string[], removeLinkedEvents = false) {
    for (const id of ids) await this.deletePlan(id, removeLinkedEvents);
  }
  static async confirmPlan(id: string) {
    const plan = await this.getPlan(id);
    if (!plan) throw new Error('Không tìm thấy phương án.');
    return this.confirmSections(id, plan.selectedCodes, true);
  }
  static cancelConfirmation(id: string, removeEvents: boolean) {
    return this.lifecycle(id, 'revoke', {
      calendarAction: removeEvents ? 'remove' : 'keep',
      acknowledged: true,
    });
  }
}
