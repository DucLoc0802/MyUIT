import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BackupService,
  BACKUP_FORMAT,
  CURRENT_SCHEMA_VERSION,
  TXT_ENVELOPE_PREFIX,
} from './backup.ts';

test('BackupService validates malformed or non-JSON payloads safely', () => {
  const invalidJson = BackupService.validateBackup('{ invalid json');
  assert.equal(invalidJson.valid, false);
  assert.ok(invalidJson.errors.length > 0);

  const missingFormat = BackupService.validateBackup(
    JSON.stringify({ schemaVersion: 1, data: {} }),
  );
  assert.equal(missingFormat.valid, false);

  const invalidVersion = BackupService.validateBackup(
    JSON.stringify({ format: BACKUP_FORMAT, schemaVersion: 999, data: {} }),
  );
  assert.equal(invalidVersion.valid, false);
});

test('BackupService validates valid backup payload and preserves records', async () => {
  const validPayload = {
    format: BACKUP_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    data: {
      profile: {
        id: 'current',
        displayName: 'Nguyễn Văn A',
        timezone: 'Asia/Ho_Chi_Minh',
        curriculumId: 'he-thong-thong-tin',
        specializationId: null,
        curriculumVersionId: null,
        academicCohort: '2024',
        seminarCourseCodes: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      preferences: {
        id: 'settings',
        reducedMotion: true,
        appearance: 'dark',
        sidebarCollapsed: false,
        calendarDensity: 'compact',
        eveningSlotsVisible: true,
        updatedAt: new Date().toISOString(),
      },
      academicPlan: {
        id: 'default',
        attempts: [
          {
            id: 'IT001',
            semester: 1,
            courseCode: 'IT001',
            courseName: 'Nhập môn lập trình',
            credits: 4,
            actual: 9,
            kind: 'numeric',
            result: 'unknown',
            attemptType: 'initial',
            lectureCredits: null,
            practiceCredits: null,
            expected: null,
            catalogCode: null,
            programId: null,
          },
        ],
        updatedAt: new Date().toISOString(),
      },
      registrationPlans: [],
      timetableImports: [],
      studyTasks: [],
      studyNotes: [],
      events: [
        {
          id: 'ev-1',
          title: 'Học Nhập môn lập trình',
          category: 'class',
          date: '2024-10-21',
          start: '07:30',
          end: '10:00',
          location: 'C101',
          weekdays: [],
          recurrenceEnd: null,
          updatedAt: new Date().toISOString(),
        },
      ],
      goals: [
        {
          id: 'goal-1',
          title: 'Học tiếng Anh mỗi ngày',
          category: 'Ngoại ngữ',
          status: 'active',
          startDate: '2024-10-01',
          endDate: '2024-12-31',
          entries: [{ date: '2024-10-21', studied: true, rating: 8 }],
          currentStreak: 1,
          bestStreak: 1,
          totalDays: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    },
  };

  const validation = BackupService.validateBackup(JSON.stringify(validPayload));
  assert.equal(validation.valid, true, JSON.stringify(validation.errors));
  assert.equal(validation.errors.length, 0);
  assert.equal(validation.summary?.attemptsCount, 1);
  assert.equal(validation.summary?.eventsCount, 1);
  assert.equal(validation.summary?.goalsCount, 1);
  assert.equal(validation.summary?.profileName, 'Nguyễn Văn A');

  // Test restore
  const restoreResult = await BackupService.restoreBackup(validPayload);
  assert.equal(restoreResult.success, true);

  // Test export returns restored data
  const exported = await BackupService.exportBackupObject();
  assert.equal(exported.data.profile.displayName, 'Nguyễn Văn A');
  assert.equal(exported.data.preferences.appearance, 'dark');
  assert.equal(exported.data.academicPlan.attempts.length, 1);
  assert.equal(exported.data.events.length, 1);
  assert.equal(exported.data.goals.length, 1);
});

test('BackupService encodes and restores TXT backup format deterministically', async () => {
  const txt = await BackupService.exportTxtBackup();
  assert.ok(txt.startsWith(TXT_ENVELOPE_PREFIX));

  // Validates TXT directly
  const validation = BackupService.validateBackup(txt);
  assert.equal(validation.valid, true);
  assert.equal(validation.errors.length, 0);
  assert.equal(validation.payload?.format, BACKUP_FORMAT);
  assert.equal(validation.payload?.schemaVersion, CURRENT_SCHEMA_VERSION);

  // Rejects corrupted TXT
  const corruptPrefix = BackupService.validateBackup('INVALID-PREFIX:abc');
  assert.equal(corruptPrefix.valid, false);

  const corruptBase64 = BackupService.validateBackup(
    `${TXT_ENVELOPE_PREFIX}!!!not-base-64!!!`,
  );
  assert.equal(corruptBase64.valid, false);

  // Decoded JSON matches original snapshot semantically
  const decodedJson = BackupService.decodeTxtBackup(txt);
  const parsed = JSON.parse(decodedJson);
  assert.equal(parsed.format, BACKUP_FORMAT);
  assert.equal(parsed.data.profile.displayName, 'Nguyễn Văn A');

  // Restores from TXT string
  const restoreResult = await BackupService.restoreBackup(txt);
  assert.equal(restoreResult.success, true);

  const exportedAfter = await BackupService.exportBackupObject();
  assert.equal(exportedAfter.data.profile.displayName, 'Nguyễn Văn A');
  assert.equal(exportedAfter.data.academicPlan.attempts.length, 1);
});
