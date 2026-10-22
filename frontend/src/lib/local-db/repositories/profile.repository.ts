import { LocalDatabase } from '../database.ts';
import type { LocalProfile } from '../types.ts';

const DEFAULT_PROFILE: LocalProfile = {
  id: 'current',
  displayName: 'Sinh viên UIT',
  timezone: 'Asia/Ho_Chi_Minh',
  curriculumId: null,
  specializationId: null,
  curriculumVersionId: null,
  academicCohort: null,
  seminarCourseCodes: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export class ProfileRepository {
  static async getProfile(): Promise<LocalProfile> {
    const existing = await LocalDatabase.get<LocalProfile>(
      'profile',
      'current',
    );
    return existing ?? structuredClone(DEFAULT_PROFILE);
  }

  static async updateProfile(
    patch: Partial<Omit<LocalProfile, 'id' | 'createdAt'>>,
    expectedRevision?: string,
  ): Promise<LocalProfile> {
    return LocalDatabase.transaction(['profile'], 'readwrite', async (tx) => {
      const current =
        (await tx.get<LocalProfile>('profile', 'current')) ?? DEFAULT_PROFILE;
      if (expectedRevision && current.updatedAt !== expectedRevision)
        throw new Error('Hồ sơ đã thay đổi; tải lại trước khi lưu.');
      const updated = {
        ...current,
        ...patch,
        id: 'current' as const,
        updatedAt: new Date().toISOString(),
      };
      await tx.put('profile', updated);
      return updated;
    });
  }

  static async saveProfile(
    patch: Partial<Omit<LocalProfile, 'id' | 'createdAt'>>,
  ): Promise<LocalProfile> {
    return this.updateProfile(patch);
  }
}
