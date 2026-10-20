import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGoalDto, JournalDto, UpdateGoalDto } from './goals.dto';
import { dateOnly, iso, range, stats, todayIn } from '../common/dates';
import { Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
@Injectable()
export class GoalsService {
  constructor(private readonly prisma: PrismaService) {}
  async owned(ownerId: string, id: string) {
    const goal = await this.prisma.learningGoal.findFirst({
      where: { id, ownerId },
      include: { entries: { orderBy: { date: 'asc' } } },
    });
    if (!goal) throw new NotFoundException('Không tìm thấy mục tiêu.');
    return goal;
  }
  serialize(
    goal: Prisma.LearningGoalGetPayload<{ include: { entries: true } }>,
    timezone: string,
  ) {
    return {
      ...goal,
      startDate: iso(goal.startDate),
      endDate: iso(goal.endDate),
      entries: goal.entries.map((e) => ({
        date: iso(e.date),
        checkedIn: e.checkedIn,
        note: e.note,
        rating: e.rating,
      })),
      statistics: stats(
        goal.entries,
        goal.startDate,
        goal.endDate,
        goal.completedAt
          ? DateTime.fromJSDate(goal.completedAt).setZone(timezone).toISODate()!
          : todayIn(timezone),
      ),
    };
  }
  async list(ownerId: string, timezone: string, status?: string) {
    if (status && !['active', 'completed', 'archived'].includes(status))
      throw new UnprocessableEntityException('Trạng thái không hợp lệ.');
    return (
      await this.prisma.learningGoal.findMany({
        where: { ownerId, ...(status ? { status } : {}) },
        include: { entries: { orderBy: { date: 'asc' } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      })
    ).map((g) => this.serialize(g, timezone));
  }
  async create(ownerId: string, dto: CreateGoalDto, timezone: string) {
    const startDate = dateOnly(dto.startDate),
      endDate = dateOnly(dto.endDate);
    if (startDate > endDate)
      throw new UnprocessableEntityException(
        'Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.',
      );
    return this.serialize(
      await this.prisma.learningGoal.create({
        data: { ...dto, ownerId, startDate, endDate },
        include: { entries: true },
      }),
      timezone,
    );
  }
  async update(
    ownerId: string,
    id: string,
    dto: UpdateGoalDto,
    timezone: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.locked(tx, ownerId, id);
      const startDate = dto.startDate
        ? dateOnly(dto.startDate)
        : existing.startDate;
      const endDate = dto.endDate ? dateOnly(dto.endDate) : existing.endDate;
      if (startDate > endDate)
        throw new UnprocessableEntityException(
          'Khoảng thời gian không hợp lệ.',
        );
      const status = dto.status ?? existing.status;
      if (status === 'completed' && existing.status === 'archived')
        throw new ConflictException(
          'Mở lại mục tiêu đã lưu trữ trước khi hoàn thành.',
        );
      const completedAt =
        status === 'active'
          ? null
          : status === 'completed' && existing.status === 'active'
            ? new Date()
            : existing.completedAt;
      return this.serialize(
        await tx.learningGoal.update({
          where: { id },
          data: {
            ...dto,
            startDate,
            endDate,
            completedAt,
            ...(status === 'completed' || completedAt
              ? { reminder: false }
              : {}),
          },
          include: { entries: { orderBy: { date: 'asc' } } },
        }),
        timezone,
      );
    });
  }
  private async locked(
    tx: Prisma.TransactionClient,
    ownerId: string,
    id: string,
  ) {
    // Lifecycle and daily writes serialize on the same owned row: no check-in can race past completion.
    await tx.$queryRaw(
      Prisma.sql`SELECT "id" FROM "LearningGoal" WHERE "id" = ${id}::uuid AND "ownerId" = ${ownerId}::uuid FOR UPDATE`,
    );
    const goal = await tx.learningGoal.findFirst({
      where: { id, ownerId },
      include: { entries: { orderBy: { date: 'asc' } } },
    });
    if (!goal) throw new NotFoundException('Không tìm thấy mục tiêu.');
    return goal;
  }
  async remove(ownerId: string, id: string) {
    await this.owned(ownerId, id);
    await this.prisma.learningGoal.delete({ where: { id } });
  }
  async entries(ownerId: string, id: string, from: string, to: string) {
    range(from, to);
    await this.owned(ownerId, id);
    return {
      items: (
        await this.prisma.goalDailyEntry.findMany({
          where: {
            goalId: id,
            date: { gte: dateOnly(from), lte: dateOnly(to) },
          },
          orderBy: { date: 'asc' },
        })
      ).map((e) => ({
        date: iso(e.date),
        checkedIn: e.checkedIn,
        note: e.note,
        rating: e.rating,
      })),
    };
  }
  async entry(
    ownerId: string,
    id: string,
    date: string,
    timezone: string,
    update: { checkedIn: boolean } | JournalDto,
  ) {
    const day = dateOnly(date);
    return this.prisma.$transaction(async (tx) => {
      const goal = await this.locked(tx, ownerId, id);
      if (goal.status !== 'active')
        throw new ConflictException('Mục tiêu cần ở trạng thái đang học.');
      if (
        day < goal.startDate ||
        day > goal.endDate ||
        date > todayIn(timezone)
      )
        throw new UnprocessableEntityException(
          'Ngày phải nằm trong mục tiêu và không được ở tương lai.',
        );
      if (!Object.keys(update).length)
        throw new UnprocessableEntityException(
          'Cần ít nhất một trường để cập nhật.',
        );
      const entry = await tx.goalDailyEntry.upsert({
        where: { goalId_date: { goalId: id, date: day } },
        create: { goalId: id, date: day, ...update },
        update,
      });
      return {
        date: iso(entry.date),
        checkedIn: entry.checkedIn,
        note: entry.note,
        rating: entry.rating,
      };
    });
  }
}
