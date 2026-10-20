import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import { PrismaService } from '../prisma/prisma.service';
import { expand } from '../calendar/calendar.rules';
import { shift } from '../common/dates';
import { TimetableSection, sectionOccurrences } from './timetable.rules';
import { annotateSections, selectionValidation } from './section-groups';
import { eventId } from './source-provenance';
import { lockRegistrationOwner } from '../registration-plans/lifecycle.service';

/** Shared import/planning rules; reading a draft never applies it to Calendar. */
@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}
  async selection(
    ownerId: string,
    id: string,
    codes: string[],
    db: Prisma.TransactionClient = this.prisma,
  ) {
    if (new Set(codes).size !== codes.length)
      throw new UnprocessableEntityException('Không chọn trùng mã lớp.');
    const imported = await db.timetableImport.findFirstOrThrow({
      where: { id, ownerId },
    });
    const sections = annotateSections(
      imported.sections as unknown as TimetableSection[],
    );
    const selected = codes.map((code) => {
      const section = sections.find((s) => s.code === code);
      if (!section || section.scheduleStatus === 'needs_review')
        throw new UnprocessableEntityException(
          'Có lớp không tồn tại hoặc cần kiểm tra trước khi thêm lịch.',
        );
      return section;
    });
    const occurrences = selected
      .flatMap(sectionOccurrences)
      .map((o) => ({ ...o, id: eventId(id, o.code, o.date, o.meetingIndex) }));
    if (occurrences.length > 1500)
      throw new UnprocessableEntityException(
        'Chọn ít lớp hơn; tối đa 1.500 buổi mỗi lần.',
      );
    const dates = occurrences.map((o) => o.date).sort();
    const existing = dates.length
      ? await db.calendarEvent.findMany({
          where: { ownerId, date: { lte: new Date(shift(dates.at(-1)!, 1)) } },
          include: { exceptions: true },
        })
      : [];
    const selectedIds = new Set(occurrences.map((o) => o.id));
    const stored = dates.length
      ? existing
          .filter((e) => !selectedIds.has(e.id))
          .flatMap((e) =>
            expand(e, shift(dates[0]!, -1), shift(dates.at(-1)!, 1)),
          )
      : [];
    const intervals = [
      ...occurrences.map((o) => ({
        id: o.id,
        title: o.code,
        date: o.date,
        start: o.start,
        end: o.end,
      })),
      ...stored.map((o) => ({
        id: o.id,
        title: o.title,
        date: o.date,
        start: o.start,
        end: o.end,
      })),
    ].sort(
      (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start),
    );
    const conflicts: {
      first: string;
      second: string;
      date: string;
      firstTitle: string;
      secondTitle: string;
    }[] = [];
    // Imported events always use UIT's zone; normalize existing events before comparing.
    const instants = new Map(
      stored.map((o) => [
        o.id,
        { start: Date.parse(o.startsAt), end: Date.parse(o.endsAt) },
      ]),
    );
    const all = intervals
      .map((o) => ({
        ...o,
        ...(instants.get(o.id) ?? {
          start: DateTime.fromISO(`${o.date}T${o.start}`, {
            zone: 'Asia/Ho_Chi_Minh',
          }).toMillis(),
          end: DateTime.fromISO(`${o.date}T${o.end}`, {
            zone: 'Asia/Ho_Chi_Minh',
          }).toMillis(),
        }),
      }))
      .sort((a, b) => a.start - b.start);
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length && all[j]!.start < all[i]!.end; j++) {
        const a = all[i]!,
          b = all[j]!;
        if (
          (selectedIds.has(a.id) || selectedIds.has(b.id)) &&
          a.start < b.end &&
          b.start < a.end
        )
          conflicts.push({
            first: a.id,
            second: b.id,
            date: a.date,
            firstTitle: a.title,
            secondTitle: b.title,
          });
      }
    const unresolved = selected
      .filter((s) => s.scheduleStatus !== 'fixed')
      .map((s) => s.code);
    const chosen = new Set(selected.map((s) => s.code));
    const missingTheory = selected
      .filter(
        (s) =>
          s.theoryCode &&
          !chosen.has(s.theoryCode) &&
          !imported.selectedCodes.includes(s.theoryCode),
      )
      .map((s) => ({ code: s.code, theoryCode: s.theoryCode }));
    return {
      imported,
      selected,
      occurrences,
      conflicts,
      unresolved,
      missingTheory,
      sectionValidation: selectionValidation(sections, codes),
    };
  }
  catalog<T extends { sections: Prisma.JsonValue }>(value: T) {
    return {
      ...value,
      sections: annotateSections(
        value.sections as unknown as TimetableSection[],
      ),
    };
  }
  async calendarValidation(
    ownerId: string,
    eventIds: string[],
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const bindings = await db.importedCalendarBinding.findMany({
      where: { eventId: { in: eventIds }, event: { ownerId } },
      include: { source: true },
    });
    const issues = [...new Set(bindings.map((b) => b.importId))].flatMap(
      (importId) => {
        const same = bindings.filter((b) => b.importId === importId);
        return selectionValidation(
          same[0]!.source.sections as unknown as TimetableSection[],
          [...new Set(same.map((b) => b.code))],
        ).issues;
      },
    );
    return { valid: issues.length === 0, issues };
  }
  assertSelection(catalog: TimetableSection[], codes: string[]) {
    const validation = selectionValidation(catalog, codes);
    if (!validation.valid)
      throw new UnprocessableEntityException(
        validation.issues.map((i) => i.message),
      );
    return validation;
  }

  async schedule(ownerId: string, id: string) {
    const imported = await this.prisma.timetableImport.findFirstOrThrow({
      where: { id, ownerId },
    });
    const sections = imported.sections as unknown as TimetableSection[];
    const occurrences = [];
    for (const section of sections) {
      occurrences.push(
        ...sectionOccurrences(section).map((o) => ({
          ...o,
          id: eventId(id, o.code, o.date, o.meetingIndex),
        })),
      );
      if (occurrences.length > 50000)
        throw new UnprocessableEntityException(
          'Tệp có quá nhiều buổi để mở đồng thời. Vui lòng dùng tệp theo học kỳ.',
        );
    }
    return { occurrences };
  }
  async apply(
    ownerId: string,
    id: string,
    codes: string[],
    transaction?: Prisma.TransactionClient,
    confirmation = false,
  ) {
    const dto = { codes };
    const result = await this.selection(
      ownerId,
      id,
      codes,
      transaction ?? this.prisma,
    );
    const execute = async (tx: Prisma.TransactionClient) => {
      await lockRegistrationOwner(tx, ownerId);
      // Serialize retries and simultaneous submissions for this import, without replacing existing events.
      await tx.$queryRaw`SELECT "id" FROM "TimetableImport" WHERE "id"=${id}::uuid AND "ownerId"=${ownerId}::uuid FOR UPDATE`;
      const current = await tx.timetableImport.findUniqueOrThrow({
        where: { id },
      });
      this.assertSelection(
        current.sections as unknown as TimetableSection[],
        confirmation
          ? codes
          : [...new Set([...current.selectedCodes, ...codes])],
      );
      const fresh = new Set(
        dto.codes.filter(
          (code) => confirmation || !current.selectedCodes.includes(code),
        ),
      );
      const events = result.occurrences
        .filter((o) => fresh.has(o.code))
        .map((o) => {
          const section = result.selected.find((s) => s.code === o.code)!;
          return {
            id: o.id,
            ownerId: ownerId,
            title: `${o.code} · ${section.name}`.slice(0, 120),
            category: 'class',
            date: new Date(o.date),
            start: o.start,
            end: o.end,
            timezone: 'Asia/Ho_Chi_Minh',
            location: o.location,
            description: `TKB dự kiến UIT · ${section.format}\n${section.lecturer}\n${result.imported.fileName}\n${section.sheet}, dòng ${section.row}. Buổi được nhập riêng; lịch có thể thay đổi.`,
          };
        });
      const inserted = await tx.calendarEvent.createMany({
        data: events,
        skipDuplicates: true,
      });
      const existingIds = new Set(
        (
          await tx.calendarEvent.findMany({
            where: { ownerId, id: { in: result.occurrences.map((o) => o.id) } },
            select: { id: true },
          })
        ).map((e) => e.id),
      );
      await tx.importedCalendarBinding.createMany({
        data: result.occurrences
          .filter((o) => existingIds.has(o.id))
          .map((o) => ({
            eventId: o.id,
            importId: id,
            code: o.code,
            sourceDate: new Date(o.date),
            meetingIndex: o.meetingIndex,
          })),
        skipDuplicates: true,
      });
      const updated = await tx.timetableImport.update({
        where: { id },
        data: {
          selectedCodes: [...new Set([...current.selectedCodes, ...dto.codes])],
        },
      });
      return {
        createdEvents: inserted.count,
        selectedCodes: updated.selectedCodes,
      };
    };
    return transaction
      ? execute(transaction)
      : this.prisma.$transaction(execute);
  }
}
