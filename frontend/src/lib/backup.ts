import {
  validateBackupPayload,
  MAX_BACKUP_BYTES,
} from './backup-validation.ts';
import { LocalDatabase } from '../local-db/database.ts';
import type { PersonalStudyNote, StudyTask } from '../domain/study/study.ts';
import { ProfileRepository } from '../local-db/repositories/profile.repository.ts';
import { PreferencesRepository } from '../local-db/repositories/preferences.repository.ts';
import { AcademicRepository } from '../local-db/repositories/academic.repository.ts';
import type {
  LocalProfile,
  LocalPreferences,
  LocalAcademicPlan,
  LocalRegistrationPlan,
  LocalTimetableImport,
  LocalEvent,
  LocalGoal,
} from '../local-db/types.ts';

export const BACKUP_FORMAT = 'MYUIT_LOCAL_BACKUP';
export const CURRENT_SCHEMA_VERSION = 2;
export const APP_VERSION = '1.0.0';
export const TXT_ENVELOPE_PREFIX = 'MYUIT-BACKUP-V1:';

export interface BackupPayload {
  format: string;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: {
    profile: LocalProfile;
    preferences: LocalPreferences;
    academicPlan: LocalAcademicPlan;
    registrationPlans: LocalRegistrationPlan[];
    timetableImports: LocalTimetableImport[];
    events: LocalEvent[];
    goals: LocalGoal[];
    studyTasks?: StudyTask[];
    studyNotes?: PersonalStudyNote[];
  };
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  payload?: BackupPayload;
  summary?: {
    profileName: string;
    curriculumId: string | null;
    attemptsCount: number;
    registrationPlansCount: number;
    eventsCount: number;
    goalsCount: number;
    studyTasksCount?: number;
    studyNotesCount?: number;
  };
}

function utf8ToBase64(str: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'utf8').toString('base64');
  }
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToUtf8(str: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(str, 'base64').toString('utf8');
  }
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export class BackupService {
  static async exportBackup(): Promise<string> {
    const payload = await this.exportBackupObject();
    return JSON.stringify(payload, null, 2);
  }

  static async exportTxtBackup(): Promise<string> {
    const json = await this.exportBackup();
    const encoded = utf8ToBase64(json);
    return `${TXT_ENVELOPE_PREFIX}${encoded}`;
  }

  static decodeTxtBackup(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed.startsWith(TXT_ENVELOPE_PREFIX)) {
      throw new Error(
        `Mã sao lưu TXT không đúng định dạng (cần bắt đầu bằng "${TXT_ENVELOPE_PREFIX}").`,
      );
    }
    const payload = trimmed.slice(TXT_ENVELOPE_PREFIX.length);
    if (!payload) {
      throw new Error('Nội dung mã sao lưu TXT bị rỗng.');
    }
    try {
      return base64ToUtf8(payload);
    } catch {
      throw new Error(
        'Nội dung mã sao lưu TXT bị lỗi mã hóa hoặc không hợp lệ.',
      );
    }
  }

  static async exportBackupObject(): Promise<BackupPayload> {
    const snapshot = await LocalDatabase.exportAllData();
    const profile =
      (snapshot.profile.find((v) => (v as LocalProfile).id === 'current') as
        LocalProfile | undefined) ?? (await ProfileRepository.getProfile());
    const preferences =
      (snapshot.preferences.find(
        (v) => (v as LocalPreferences).id === 'settings',
      ) as LocalPreferences | undefined) ??
      (await PreferencesRepository.getPreferences());
    const academicPlan =
      (snapshot.academic_plans.find(
        (v) => (v as LocalAcademicPlan).id === 'default',
      ) as LocalAcademicPlan | undefined) ??
      (await AcademicRepository.getAcademicPlan());
    const registrationPlans =
      snapshot.registration_plans as LocalRegistrationPlan[];
    const timetableImports =
      snapshot.timetable_imports as LocalTimetableImport[];
    const events = snapshot.events as LocalEvent[];
    const goals = snapshot.goals as LocalGoal[];

    return {
      format: BACKUP_FORMAT,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      data: {
        profile,
        preferences,
        academicPlan,
        registrationPlans,
        timetableImports,
        events,
        goals,
        studyTasks: snapshot.study_tasks as StudyTask[],
        studyNotes: snapshot.study_notes as PersonalStudyNote[],
      },
    };
  }

  static validateBackup(raw: string | unknown): ValidationResult {
    if (
      typeof raw === 'string' &&
      new TextEncoder().encode(raw).byteLength > MAX_BACKUP_BYTES * 1.5
    )
      return {
        valid: false,
        errors: ['Bản sao lưu vượt giới hạn 20 MB dữ liệu.'],
      };
    let parsed: unknown;
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      let jsonText = trimmed;
      if (trimmed.startsWith(TXT_ENVELOPE_PREFIX)) {
        try {
          jsonText = this.decodeTxtBackup(trimmed);
        } catch (e) {
          return {
            valid: false,
            errors: [
              e instanceof Error ? e.message : 'Lỗi giải mã bản sao lưu TXT.',
            ],
          };
        }
      }
      try {
        if (new TextEncoder().encode(jsonText).byteLength > MAX_BACKUP_BYTES)
          throw new Error('Bản sao lưu vượt giới hạn 20 MB dữ liệu.');
        parsed = JSON.parse(jsonText);
      } catch {
        return {
          valid: false,
          errors: ['Định dạng bản sao lưu không phải là JSON hoặc TXT hợp lệ.'],
        };
      }
    } else {
      parsed = raw;
    }

    if (!parsed || typeof parsed !== 'object') {
      return {
        valid: false,
        errors: ['Nội dung sao lưu phải là một đối tượng dữ liệu.'],
      };
    }

    const obj = parsed as Record<string, unknown>;
    const errors: string[] = [];

    if (obj.format !== BACKUP_FORMAT) {
      errors.push(
        `Định dạng sao lưu không hợp lệ (kỳ vọng "${BACKUP_FORMAT}").`,
      );
    }

    if (
      obj.schemaVersion !== 1 &&
      obj.schemaVersion !== CURRENT_SCHEMA_VERSION
    ) {
      errors.push(`Phiên bản schema ${obj.schemaVersion} không được hỗ trợ.`);
    }

    if (!obj.data || typeof obj.data !== 'object') {
      errors.push('Thiếu phần dữ liệu "data" trong bản sao lưu.');
      return { valid: false, errors };
    }

    const data = obj.data as Record<string, unknown>;

    if (!Array.isArray(data.events)) errors.push('"events" phải là một mảng.');
    if (!Array.isArray(data.goals)) errors.push('"goals" phải là một mảng.');
    if (!Array.isArray(data.registrationPlans))
      errors.push('"registrationPlans" phải là một mảng.');

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    let payload: BackupPayload;
    try {
      payload = validateBackupPayload(parsed);
    } catch (error) {
      return {
        valid: false,
        errors: [
          error instanceof Error ? error.message : 'Bản sao lưu không hợp lệ.',
        ],
      };
    }
    return {
      valid: true,
      errors: [],
      payload,
      summary: {
        profileName: payload.data.profile?.displayName || 'Sinh viên UIT',
        curriculumId: payload.data.profile?.curriculumId || null,
        attemptsCount: payload.data.academicPlan?.attempts?.length ?? 0,
        registrationPlansCount: payload.data.registrationPlans?.length ?? 0,
        eventsCount: payload.data.events?.length ?? 0,
        goalsCount: payload.data.goals?.length ?? 0,
        studyTasksCount: payload.data.studyTasks?.length,
        studyNotesCount: payload.data.studyNotes?.length,
      },
    };
  }

  static async restoreBackup(
    raw: string | unknown,
  ): Promise<{ success: boolean; errors?: string[] }> {
    const validation = this.validateBackup(raw);
    if (!validation.valid || !validation.payload) {
      return { success: false, errors: validation.errors };
    }

    const payload = validation.payload;

    try {
      await LocalDatabase.importAllData({
        profile: [payload.data.profile],
        preferences: [payload.data.preferences],
        academic_plans: [payload.data.academicPlan],
        registration_plans: payload.data.registrationPlans,
        timetable_imports: payload.data.timetableImports,
        events: payload.data.events,
        goals: payload.data.goals,
        study_tasks: payload.data.studyTasks,
        study_notes: payload.data.studyNotes,
      });
      return { success: true };
    } catch (error) {
      return {
        success: false,
        errors: [
          error instanceof Error
            ? error.message
            : 'Khôi phục thất bại; dữ liệu cũ vẫn được giữ nguyên.',
        ],
      };
    }
  }

  static async downloadBackupFile(
    format: 'json' | 'txt' = 'json',
    filename = 'myuit-backup',
  ): Promise<void> {
    const dateStr = new Date().toISOString().slice(0, 10);
    if (format === 'txt') {
      const txt = await this.exportTxtBackup();
      const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}-${dateStr}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else {
      const json = await this.exportBackup();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }
}
