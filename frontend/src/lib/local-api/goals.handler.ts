import { dateOnly } from '../../domain/common/dates.ts';
import {
  localDate,
  statistics,
  transitionDemoGoal,
  type Goal,
} from '../../domain/learning-goals/goals.ts';
import { GoalsRepository } from '../../local-db/repositories/goals.repository.ts';
import { ProfileRepository } from '../../local-db/repositories/profile.repository.ts';
import type { LocalGoal } from '../../local-db/types.ts';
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
export async function handleGoals(request: LocalRequest): Promise<unknown> {
  const { pathname, method, body } = request;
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
  return NOT_HANDLED;
}

import { NOT_HANDLED, type LocalRequest } from './request.ts';
