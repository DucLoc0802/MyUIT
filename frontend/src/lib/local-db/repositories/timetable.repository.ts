import { LocalDatabase } from '../database.ts';
import type { LocalEvent } from '../types.ts';

export class TimetableRepository {
  static async getAllRawEvents(): Promise<LocalEvent[]> {
    return LocalDatabase.getAll<LocalEvent>('events');
  }

  static async getEvent(id: string): Promise<LocalEvent | null> {
    return LocalDatabase.get<LocalEvent>('events', id);
  }

  static async saveEvent(event: LocalEvent): Promise<LocalEvent> {
    const updated = {
      ...event,
      updatedAt: new Date().toISOString(),
    };
    await LocalDatabase.put('events', updated);
    return updated;
  }

  static async deleteEvent(id: string): Promise<void> {
    await LocalDatabase.delete('events', id);
  }

  static async deleteEventsByRegistrationPlan(
    registrationPlanId: string,
  ): Promise<void> {
    const all = await this.getAllRawEvents();
    for (const ev of all) {
      if (ev.registrationPlanId === registrationPlanId) {
        await this.deleteEvent(ev.id);
      }
    }
  }

  static async addRecurrenceException(
    eventId: string,
    dateToSkip: string,
  ): Promise<void> {
    const event = await this.getEvent(eventId);
    if (!event) return;
    const exceptions = event.exceptions ? [...event.exceptions] : [];
    exceptions.push({ date: dateToSkip, cancelled: true });
    await this.saveEvent({
      ...event,
      exceptions,
    });
  }
}
