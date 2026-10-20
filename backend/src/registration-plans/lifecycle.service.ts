import {
  ConflictException,
  Injectable,
  Module,
  NotFoundException,
  OnApplicationBootstrap,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, type RegistrationPlan } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { eventId, type ImportedClass } from '../timetable/source-provenance';
import {
  sectionOccurrences,
  type TimetableSection,
} from '../timetable/timetable.rules';
import { annotateSections } from '../timetable/section-groups';
import { confirmationGroups, importedSnapshots } from './lifecycle.rules';
import { iso } from '../common/dates';

export async function lockRegistrationOwner(
  tx: Prisma.TransactionClient,
  ownerId: string,
) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(608172, hashtext(${ownerId}))`;
}
export type LifecycleOptions = {
  groupId?: string;
  calendarAction?: 'keep' | 'remove';
  acknowledged?: boolean;
  expectedRevision?: string;
};
type Scope = 'revoke' | 'delete';
@Injectable()
export class RegistrationLifecycleService implements OnApplicationBootstrap {
  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    await this.reconcileLegacy();
  }

  async reconcileLegacy() {
    // Add missing identities only. Never create meetings or reactivate a revoked group.
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(70401018)`;
        const sources = await tx.timetableImport.findMany({
          where: { NOT: { selectedCodes: { isEmpty: true } } },
        });
        for (const source of sources) {
          await lockRegistrationOwner(tx, source.ownerId);
          const occurrences = (source.sections as unknown as TimetableSection[])
            .filter((s) => source.selectedCodes.includes(s.code))
            .flatMap(sectionOccurrences)
            .map((o) => ({
              ...o,
              id: eventId(source.id, o.code, o.date, o.meetingIndex),
            }));
          for (let offset = 0; offset < occurrences.length; offset += 2000) {
            const batch = occurrences.slice(offset, offset + 2000);
            const existing = new Set(
              (
                await tx.calendarEvent.findMany({
                  where: {
                    ownerId: source.ownerId,
                    id: { in: batch.map((o) => o.id) },
                  },
                  select: { id: true },
                })
              ).map((e) => e.id),
            );
            await tx.importedCalendarBinding.createMany({
              data: batch
                .filter((o) => existing.has(o.id))
                .map((o) => ({
                  eventId: o.id,
                  importId: source.id,
                  code: o.code,
                  sourceDate: new Date(o.date),
                  meetingIndex: o.meetingIndex,
                })),
              skipDuplicates: true,
            });
          }
        }
        for (const plan of await tx.registrationPlan.findMany()) {
          await lockRegistrationOwner(tx, plan.ownerId);
          const snapshots = importedSnapshots(plan.sections);
          if (snapshots) {
            const codes = snapshots
              .filter((s) => s.registered)
              .map((s) => s.code);
            if (codes.length)
              await this.activate(
                tx,
                plan.ownerId,
                plan.id,
                snapshots[0]!.importId,
                codes,
                undefined,
                true,
              );
          } else if (plan.confirmed) {
            const ids = Array.isArray(plan.sections)
              ? plan.sections.flatMap((s) =>
                  s &&
                  typeof s === 'object' &&
                  !Array.isArray(s) &&
                  typeof s.id === 'string'
                    ? [s.id]
                    : [],
                )
              : [];
            await this.activateCalendarPlan(
              tx,
              plan.ownerId,
              plan.id,
              ids,
              true,
            );
          }
        }
      },
      { maxWait: 30000, timeout: 120000 },
    );
  }

  async activate(
    tx: Prisma.TransactionClient,
    ownerId: string,
    planId: string,
    importId: string,
    codes: string[],
    eventIds?: string[],
    initialOnly = false,
  ) {
    const source = await tx.timetableImport.findFirst({
      where: { id: importId, ownerId },
    });
    if (!source) return;
    for (const candidate of confirmationGroups(
      source.sections as unknown as TimetableSection[],
      codes,
    )) {
      const unique = {
        planId_importId_groupKey: { planId, importId, groupKey: candidate.key },
      };
      const prior = await tx.registrationConfirmationGroup.findUnique({
        where: unique,
      });
      if (initialOnly && prior) continue;
      const group = await tx.registrationConfirmationGroup.upsert({
        where: unique,
        create: {
          planId,
          importId,
          groupKey: candidate.key,
          codes: candidate.codes,
          active: true,
        },
        update:
          prior?.active &&
          JSON.stringify([...prior.codes].sort()) ===
            JSON.stringify([...candidate.codes].sort())
            ? {}
            : {
                codes: candidate.codes,
                active: true,
                updatedAt: new Date(
                  Math.max(Date.now(), (prior?.updatedAt.getTime() ?? 0) + 1),
                ),
              },
      });
      const obsolete = await tx.confirmationCalendarBinding.findMany({
        where: {
          groupId: group.id,
          binding: { code: { notIn: candidate.codes } },
        },
      });
      if (obsolete.length) {
        await tx.importedCalendarBinding.updateMany({
          where: { eventId: { in: obsolete.map((b) => b.eventId) } },
          data: { retained: true },
        });
        await tx.confirmationCalendarBinding.deleteMany({
          where: {
            groupId: group.id,
            eventId: { in: obsolete.map((b) => b.eventId) },
          },
        });
      }
      const bindings = await tx.importedCalendarBinding.findMany({
        where: {
          importId,
          code: { in: candidate.codes },
          event: { ownerId },
          ...(eventIds ? { eventId: { in: eventIds } } : {}),
        },
        select: { eventId: true },
      });
      await tx.confirmationCalendarBinding.createMany({
        data: bindings.map((b) => ({ groupId: group.id, eventId: b.eventId })),
        skipDuplicates: true,
      });
    }
  }
  async activateCalendarPlan(
    tx: Prisma.TransactionClient,
    ownerId: string,
    planId: string,
    eventIds: string[],
    initialOnly = false,
  ) {
    const bindings = await tx.importedCalendarBinding.findMany({
      where: { eventId: { in: eventIds }, event: { ownerId } },
    });
    for (const importId of new Set(bindings.map((b) => b.importId))) {
      const same = bindings.filter((b) => b.importId === importId);
      await this.activate(
        tx,
        ownerId,
        planId,
        importId,
        [...new Set(same.map((b) => b.code))],
        same.map((b) => b.eventId),
        initialOnly,
      );
    }
  }

  async metadata(ownerId: string, ids: string[]) {
    const result = new Map<
      string,
      ImportedClass & {
        confirmation: {
          state: 'confirmed' | 'retained' | 'imported';
          groups: {
            id: string;
            planId: string;
            planTitle: string;
            parentClassCode: string;
            codes: string[];
          }[];
        };
      }
    >();
    if (!ids.length) return result;
    const rows = await this.prisma.importedCalendarBinding.findMany({
      where: { eventId: { in: ids }, event: { ownerId } },
      include: {
        source: true,
        confirmations: {
          where: { group: { active: true } },
          include: {
            group: {
              include: {
                plan: { select: { id: true, title: true, ownerId: true } },
              },
            },
          },
        },
      },
    });
    const catalogs = new Map<
      string,
      ReturnType<typeof annotateSections<TimetableSection>>
    >();
    for (const row of rows) {
      const catalog =
        catalogs.get(row.importId) ??
        annotateSections(row.source.sections as unknown as TimetableSection[]);
      catalogs.set(row.importId, catalog);
      const section = catalog.find((s) => s.code === row.code),
        meeting = section?.meetings[row.meetingIndex];
      if (!section || !meeting) continue;
      const groups = row.confirmations
        .filter((ref) => ref.group.plan.ownerId === ownerId)
        .map(({ group }) => ({
          id: group.id,
          planId: group.planId,
          planTitle: group.plan.title,
          parentClassCode: group.groupKey.split('|').slice(1).join('|'),
          codes: group.codes,
        }));
      result.set(row.eventId, {
        importId: row.importId,
        code: section.code,
        courseCode: section.courseCode,
        name: section.name,
        component: section.component,
        parentClassCode: section.parentClassCode,
        format: section.format,
        lecturer: section.lecturer,
        periods: meeting.periods,
        start: meeting.start,
        end: meeting.end,
        sourceDate: iso(row.sourceDate),
        startDate: section.startDate,
        endDate: section.endDate,
        confirmation: {
          state: groups.length
            ? 'confirmed'
            : row.retained
              ? 'retained'
              : 'imported',
          groups,
        },
      });
    }
    return result;
  }

  private async load(
    db: Prisma.TransactionClient,
    ownerId: string,
    planId: string,
  ) {
    const plan = await db.registrationPlan.findFirstOrThrow({
      where: { id: planId, ownerId },
    });
    const groups = await db.registrationConfirmationGroup.findMany({
      where: { planId },
      orderBy: { id: 'asc' },
      include: {
        calendarBindings: {
          include: {
            binding: {
              include: {
                event: { include: { exceptions: true } },
                confirmations: {
                  include: {
                    group: { select: { planId: true, active: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    return { plan, groups };
  }
  async summary(
    ownerId: string,
    planId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const { plan, groups } = await this.load(db, ownerId, planId);
    const sources = await db.timetableImport.findMany({
      where: {
        id: { in: [...new Set(groups.map((g) => g.importId))] },
        ownerId,
      },
      select: { id: true, sections: true },
    });
    return {
      confirmedGroups: groups.filter((g) => g.active).length,
      calendarSeries: new Set(
        groups.flatMap((g) => g.calendarBindings.map((b) => b.eventId)),
      ).size,
      groups: groups.map((g) => ({
        id: g.id,
        importId: g.importId,
        parentClassCode: g.groupKey.split('|').slice(1).join('|'),
        codes: g.codes,
        active: g.active,
        calendarSeries: g.calendarBindings.length,
        missingSeries: importedSnapshots(plan.sections)
          ? Math.max(
              0,
              (
                (sources.find((s) => s.id === g.importId)?.sections ??
                  []) as unknown as TimetableSection[]
              )
                .filter((s) => g.codes.includes(s.code))
                .flatMap(sectionOccurrences).length - g.calendarBindings.length,
            )
          : 0,
      })),
    };
  }
  private async buildImpact(
    db: Prisma.TransactionClient,
    ownerId: string,
    planId: string,
    scope: Scope,
    groupId?: string,
  ) {
    const { plan, groups } = await this.load(db, ownerId, planId);
    if (groupId && !groups.some((g) => g.id === groupId))
      throw new NotFoundException(
        'Không tìm thấy nhóm xác nhận trong phương án.',
      );
    const affected =
      scope === 'delete'
        ? groups
        : groups.filter((g) => g.active && (!groupId || g.id === groupId));
    const target = new Set(affected.map((g) => g.id));
    const bindings = [
      ...new Map(
        affected.flatMap((g) =>
          g.calendarBindings.map((ref) => [ref.eventId, ref.binding] as const),
        ),
      ).values(),
    ].sort((a, b) => a.eventId.localeCompare(b.eventId));
    const otherPlans = await db.registrationPlan.findMany({
      where: { ownerId, id: { not: planId } },
      select: { id: true, sections: true },
    });
    const legacyReferences = otherPlans
      .flatMap((other) =>
        !importedSnapshots(other.sections) && Array.isArray(other.sections)
          ? other.sections.flatMap((section) =>
              section &&
              typeof section === 'object' &&
              !Array.isArray(section) &&
              typeof section.id === 'string'
                ? [section.id]
                : [],
            )
          : [],
      )
      .sort();
    const removable = bindings.filter(
      (b) =>
        !b.confirmations.some((ref) => !target.has(ref.groupId)) &&
        !legacyReferences.includes(b.eventId),
    );
    const revision = createHash('sha256')
      .update(
        JSON.stringify([
          plan,
          legacyReferences,
          groups.map((g) => ({
            id: g.id,
            codes: g.codes,
            active: g.active,
            updatedAt: g.updatedAt,
          })),
          bindings.map((b) => ({
            ...b,
            confirmations: b.confirmations
              .slice()
              .sort((a, c) => a.groupId.localeCompare(c.groupId)),
            event: {
              ...b.event,
              exceptions: b.event.exceptions
                .slice()
                .sort((a, c) => a.id.localeCompare(c.id)),
            },
          })),
        ]),
      )
      .digest('hex');
    const snapshots = importedSnapshots(plan.sections);
    const impact = {
      planId,
      planTitle: plan.title,
      scope,
      groupId: groupId ?? null,
      confirmedGroups: affected.filter((g) => g.active).length,
      calendarSeries: bindings.length,
      removableSeries: removable.length,
      sharedSeries: bindings.length - removable.length,
      revision,
      groups: affected.map((g) => ({
        id: g.id,
        parentClassCode: g.groupKey.split('|').slice(1).join('|'),
        active: g.active,
        codes: g.codes,
      })),
      sections: affected.flatMap((g) =>
        g.codes.map((code) => ({
          code,
          title: snapshots?.find((s) => s.code === code)?.title ?? code,
        })),
      ),
      requiresChoice: affected.some((g) => g.active) || bindings.length > 0,
    };
    return { plan, affected, bindings, removable, impact };
  }
  async impact(
    ownerId: string,
    planId: string,
    scope: Scope = 'revoke',
    groupId?: string,
  ) {
    return (
      await this.buildImpact(this.prisma, ownerId, planId, scope, groupId)
    ).impact;
  }
  private clearedSections(plan: RegistrationPlan, codes: Set<string>) {
    const snapshots = importedSnapshots(plan.sections);
    return snapshots
      ? snapshots.map((s) => ({
          ...s,
          registered: codes.has(s.code) ? false : s.registered,
        }))
      : plan.sections;
  }
  async change(
    ownerId: string,
    planId: string,
    scope: Scope,
    options: LifecycleOptions,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, ownerId);
      await tx.$queryRaw`SELECT "id" FROM "RegistrationPlan" WHERE "id"=${planId}::uuid AND "ownerId"=${ownerId}::uuid FOR UPDATE`;
      const state = await this.buildImpact(
        tx,
        ownerId,
        planId,
        scope,
        options.groupId,
      );
      if (scope === 'revoke' && !state.affected.length)
        return {
          alreadyInactive: true,
          revokedGroups: 0,
          removedCalendarSeries: 0,
          keptCalendarSeries: 0,
          sharedCalendarSeries: 0,
          planDeleted: false,
        };
      if (
        state.impact.requiresChoice &&
        (!options.acknowledged ||
          !options.calendarAction ||
          !options.expectedRevision)
      )
        throw new UnprocessableEntityException(
          'Cần xem ảnh hưởng, chọn giữ/gỡ lịch và xác nhận rõ thao tác.',
        );
      if (
        state.impact.requiresChoice &&
        options.expectedRevision !== state.impact.revision
      )
        throw new ConflictException(
          'Dữ liệu xác nhận hoặc lịch đã thay đổi. Vui lòng xem lại ảnh hưởng trước khi tiếp tục.',
        );
      const ids = state.affected.map((g) => g.id),
        eventIds = state.bindings.map((b) => b.eventId);
      const remove = options.calendarAction === 'remove';
      if (remove) {
        await tx.importedCalendarBinding.updateMany({
          where: {
            eventId: {
              in: state.bindings
                .filter(
                  (b) => !state.removable.some((r) => r.eventId === b.eventId),
                )
                .map((b) => b.eventId),
            },
          },
          data: { retained: true },
        });
        await tx.confirmationCalendarBinding.deleteMany({
          where: { groupId: { in: ids } },
        });
        await tx.calendarEvent.deleteMany({
          where: { ownerId, id: { in: state.removable.map((b) => b.eventId) } },
        });
      } else
        await tx.importedCalendarBinding.updateMany({
          where: { eventId: { in: eventIds }, event: { ownerId } },
          data: { retained: true },
        });
      if (scope === 'delete')
        await tx.registrationPlan.delete({ where: { id: planId } });
      else {
        for (const group of state.affected)
          await tx.registrationConfirmationGroup.update({
            where: { id: group.id },
            data: {
              active: false,
              updatedAt: new Date(
                Math.max(Date.now(), group.updatedAt.getTime() + 1),
              ),
            },
          });
        const sections = this.clearedSections(
          state.plan,
          new Set(state.affected.flatMap((g) => g.codes)),
        );
        const remaining = importedSnapshots(sections);
        await tx.registrationPlan.update({
          where: { id: planId },
          data: {
            confirmed:
              !!remaining?.length && remaining.every((s) => s.registered),
            sections: sections as Prisma.InputJsonValue,
          },
        });
      }
      return {
        alreadyInactive: false,
        revokedGroups: state.impact.confirmedGroups,
        removedCalendarSeries: remove ? state.removable.length : 0,
        keptCalendarSeries: remove
          ? state.impact.sharedSeries
          : eventIds.length,
        sharedCalendarSeries: state.impact.sharedSeries,
        planDeleted: scope === 'delete',
      };
    });
  }
}
@Module({
  providers: [RegistrationLifecycleService],
  exports: [RegistrationLifecycleService],
})
export class RegistrationLifecycleModule {}
