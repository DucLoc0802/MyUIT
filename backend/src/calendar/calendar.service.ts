import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { dateOnly, iso, range, shift } from '../common/dates';
import { EventDto, ExceptionDto, UpdateEventDto } from './calendar.dto';
import { expand, occurs, overlaps } from './calendar.rules';
import { WeeklyEventDto } from './weekly-event.dto';
import { ACADEMIC_PERIODS } from './academic-periods';
import { createHash } from 'node:crypto';
import {
  RegistrationLifecycleService,
  lockRegistrationOwner,
} from '../registration-plans/lifecycle.service';
@Injectable()
export class CalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lifecycle: RegistrationLifecycleService,
  ) {}
  private async classMetadata(ownerId: string, ids: string[]) {
    return this.lifecycle.metadata(ownerId, ids);
  }
  async owned(ownerId: string, id: string) {
    const event = await this.prisma.calendarEvent.findFirst({
      where: { id, ownerId },
      include: { exceptions: true },
    });
    if (!event) throw new NotFoundException('Không tìm thấy sự kiện.');
    const metadata = await this.classMetadata(ownerId, [event.id]);
    return {
      ...event,
      ...(metadata?.has(event.id)
        ? { importedClass: metadata.get(event.id) }
        : {}),
    };
  }
  async list(ownerId: string, from: string, to: string) {
    range(from, to);
    const events = await this.prisma.calendarEvent.findMany({
      where: {
        ownerId,
        date: { lte: dateOnly(to) },
        OR: [
          { recurrenceEnd: { gte: dateOnly(from) } },
          { date: { gte: dateOnly(from) } },
        ],
      },
      include: { exceptions: true },
    });
    const metadata = await this.classMetadata(
      ownerId,
      events.map((e) => e.id),
    );
    const items = events
      .flatMap((e) => expand(e, from, to))
      .map((e) => ({
        ...e,
        ...(metadata.has(e.seriesId)
          ? { importedClass: metadata.get(e.seriesId) }
          : {}),
      }))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return {
      items,
      cancelledOccurrences: events.flatMap((event) =>
        metadata.has(event.id)
          ? event.exceptions
              .filter(
                (exception) =>
                  exception.cancelled &&
                  iso(exception.date) >= from &&
                  iso(exception.date) <= to &&
                  occurs(event, iso(exception.date)),
              )
              .flatMap((exception) =>
                expand(
                  {
                    ...event,
                    exceptions: event.exceptions.map((item) => ({
                      ...item,
                      cancelled: false,
                    })),
                  },
                  iso(exception.date),
                  iso(exception.date),
                ).map((occurrence) => ({
                  ...occurrence,
                  importedClass: metadata.get(event.id),
                })),
              )
          : [],
      ),
      conflicts: items.flatMap((a, i) =>
        items
          .slice(i + 1)
          .filter((b) => overlaps(a, b))
          .map((b) => ({ first: a.id, second: b.id })),
      ),
    };
  }
  private validate(dto: {
    date: string;
    start: string;
    end: string;
    weekdays: number[];
    recurrenceEnd: string | null;
  }) {
    dateOnly(dto.date);
    if (dto.end <= dto.start)
      throw new UnprocessableEntityException(
        'Giờ kết thúc phải sau giờ bắt đầu; sự kiện qua đêm cần chia thành hai ngày.',
      );
    if (dto.weekdays.length) {
      if (!dto.recurrenceEnd)
        throw new UnprocessableEntityException(
          'Lặp hằng tuần cần ngày kết thúc.',
        );
      dateOnly(dto.recurrenceEnd);
      if (
        dto.recurrenceEnd < dto.date ||
        dto.recurrenceEnd > shift(dto.date, 730)
      )
        throw new UnprocessableEntityException('Thời gian lặp tối đa hai năm.');
    } else if (dto.recurrenceEnd)
      throw new UnprocessableEntityException(
        'Chọn thứ trong tuần trước khi đặt ngày kết thúc lặp.',
      );
  }
  async create(ownerId: string, timezone: string, dto: EventDto) {
    const normalized = {
      ...dto,
      weekdays: dto.weekdays ?? [],
      recurrenceEnd: dto.recurrenceEnd ?? null,
    };
    this.validate(normalized);
    return this.prisma.calendarEvent.create({
      data: {
        ...normalized,
        ownerId,
        timezone,
        date: dateOnly(dto.date),
        recurrenceEnd: dto.recurrenceEnd ? dateOnly(dto.recurrenceEnd) : null,
      },
    });
  }
  async createWeek(ownerId: string, timezone: string, dto: WeeklyEventDto) {
    const monday = dateOnly(dto.weekStart);
    if (monday.getUTCDay() !== 1 || dto.endPeriod < dto.startPeriod)
      throw new UnprocessableEntityException(
        'Chọn tuần bắt đầu từ thứ Hai và tiết kết thúc không nhỏ hơn tiết bắt đầu.',
      );
    const first = ACADEMIC_PERIODS.find((p) => p.number === dto.startPeriod),
      last = ACADEMIC_PERIODS.find((p) => p.number === dto.endPeriod);
    if (!first || !last)
      throw new UnprocessableEntityException('Tiết học phải từ 1 đến 10.');
    const rows = [...dto.weekdays]
      .sort((a, b) => a - b)
      .map((day) => {
        const hash = createHash('sha256')
          .update(`${ownerId}:${dto.requestId}:${day}`)
          .digest('hex');
        const id = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
        return {
          id,
          ownerId,
          title: dto.title,
          category: dto.category,
          date: dateOnly(shift(dto.weekStart, day - 1)),
          start: first.start,
          end: last.end,
          timezone,
          location: '',
          description: dto.description ?? '',
          weekdays: [] as number[],
          recurrenceEnd: null,
        };
      });
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, ownerId);
      const existing = await tx.calendarEvent.findMany({
        where: { id: { in: rows.map((r) => r.id) } },
      });
      if (existing.length) {
        if (
          existing.length !== rows.length ||
          rows.some((row) => {
            const old = existing.find((r) => r.id === row.id);
            return (
              !old ||
              old.ownerId !== ownerId ||
              iso(old.date) !== iso(row.date) ||
              old.title !== row.title ||
              old.category !== row.category ||
              old.start !== row.start ||
              old.end !== row.end ||
              old.description !== row.description ||
              old.location !== '' ||
              old.timezone !== timezone ||
              old.weekdays.length ||
              old.recurrenceEnd !== null
            );
          })
        )
          throw new ConflictException(
            'Lượt lưu này đã được dùng hoặc sự kiện đã thay đổi. Tải lại lịch trước khi tạo lượt mới.',
          );
        return {
          items: existing.sort((a, b) => a.date.getTime() - b.date.getTime()),
        };
      }
      await tx.calendarEvent.createMany({ data: rows });
      return {
        items: await tx.calendarEvent.findMany({
          where: { ownerId, id: { in: rows.map((r) => r.id) } },
          orderBy: { date: 'asc' },
        }),
      };
    });
  }
  async update(ownerId: string, id: string, dto: UpdateEventDto) {
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, ownerId);
      const existing = await tx.calendarEvent.findFirstOrThrow({
        where: { id, ownerId },
        include: { exceptions: true },
      });
      const next = {
        ...existing,
        date: iso(existing.date),
        recurrenceEnd: existing.recurrenceEnd
          ? iso(existing.recurrenceEnd)
          : null,
        ...dto,
      };
      this.validate(next);
      const recurrenceChanged =
        (dto.date !== undefined && dto.date !== iso(existing.date)) ||
        (dto.weekdays !== undefined &&
          [...dto.weekdays].sort().join(',') !==
            [...existing.weekdays].sort().join(',')) ||
        (dto.recurrenceEnd !== undefined &&
          dto.recurrenceEnd !==
            (existing.recurrenceEnd ? iso(existing.recurrenceEnd) : null));
      if (
        !recurrenceChanged &&
        existing.exceptions.some(
          (exception) =>
            !exception.cancelled &&
            (exception.start ?? next.start) >= (exception.end ?? next.end),
        )
      )
        throw new UnprocessableEntityException(
          'Giờ mới làm một ngoại lệ có khoảng thời gian không hợp lệ. Vui lòng sửa ngoại lệ trước.',
        );
      const result = await tx.calendarEvent.update({
        where: { id },
        data: {
          ...dto,
          ...(dto.date ? { date: dateOnly(dto.date) } : {}),
          ...(dto.recurrenceEnd !== undefined
            ? {
                recurrenceEnd: dto.recurrenceEnd
                  ? dateOnly(dto.recurrenceEnd)
                  : null,
              }
            : {}),
        },
      });
      if (recurrenceChanged)
        await tx.eventRecurrenceException.deleteMany({
          where: { eventId: id },
        });
      return result;
    });
  }
  async remove(ownerId: string, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, ownerId);
      await tx.calendarEvent.findFirstOrThrow({ where: { id, ownerId } });
      if (
        await tx.confirmationCalendarBinding.count({
          where: { eventId: id, group: { active: true, plan: { ownerId } } },
        })
      )
        throw new ConflictException(
          'Lịch này thuộc nhóm đã xác nhận. Hủy riêng một buổi học hoặc dùng Hủy xác nhận nhóm lớp để gỡ lịch nhóm.',
        );
      await tx.calendarEvent.delete({ where: { id } });
    });
  }
  async exception(
    ownerId: string,
    id: string,
    date: string,
    dto: ExceptionDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, ownerId);
      const event = await tx.calendarEvent.findFirstOrThrow({
        where: { id, ownerId },
        include: { exceptions: true, importedBinding: true },
      });
      const day = dateOnly(date);
      if (
        (!event.weekdays.length && !event.importedBinding) ||
        !occurs(event, date)
      )
        throw new UnprocessableEntityException('Ngày không thuộc lịch lặp.');
      const existing = event.exceptions.find((e) => iso(e.date) === date);
      const start = dto.start ?? existing?.start ?? event.start;
      const end = dto.end ?? existing?.end ?? event.end;
      if (start >= end)
        throw new UnprocessableEntityException('Khoảng giờ không hợp lệ.');
      return tx.eventRecurrenceException.upsert({
        where: { eventId_date: { eventId: id, date: day } },
        create: { eventId: id, date: day, ...dto },
        update: dto,
      });
    });
  }
  async restore(ownerId: string, id: string, date: string) {
    await this.prisma.$transaction(async (tx) => {
      await lockRegistrationOwner(tx, ownerId);
      await tx.calendarEvent.findFirstOrThrow({ where: { id, ownerId } });
      await tx.eventRecurrenceException.deleteMany({
        where: { eventId: id, date: dateOnly(date) },
      });
    });
  }
}
