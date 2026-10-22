import { LocalDatabase } from '../database.ts';
import type { LocalPreferences } from '../types.ts';

const DEFAULT_PREFERENCES: LocalPreferences = {
  id: 'settings',
  reducedMotion: false,
  appearance: 'system',
  sidebarCollapsed: false,
  calendarDensity: 'comfortable',
  eveningSlotsVisible: false,
  updatedAt: new Date().toISOString(),
};

export class PreferencesRepository {
  static async getPreferences(): Promise<LocalPreferences> {
    const existing = await LocalDatabase.get<LocalPreferences>(
      'preferences',
      'settings',
    );
    return existing ?? structuredClone(DEFAULT_PREFERENCES);
  }

  static async updatePreferences(
    patch: Partial<Omit<LocalPreferences, 'id' | 'updatedAt'>>,
  ): Promise<LocalPreferences> {
    return LocalDatabase.transaction(
      ['preferences'],
      'readwrite',
      async (tx) => {
        const current =
          (await tx.get<LocalPreferences>('preferences', 'settings')) ??
          DEFAULT_PREFERENCES;
        const updated = {
          ...current,
          ...patch,
          id: 'settings' as const,
          updatedAt: new Date().toISOString(),
        };
        await tx.put('preferences', updated);
        return updated;
      },
    );
  }

  static async savePreferences(
    patch: Partial<Omit<LocalPreferences, 'id' | 'updatedAt'>>,
  ): Promise<LocalPreferences> {
    return this.updatePreferences(patch);
  }
}
