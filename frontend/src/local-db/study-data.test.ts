import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LocalDatabase } from './database.ts';
import { StudyRepository } from './repositories/study.repository.ts';
import { BackupService } from '../lib/backup.ts';
import { GoalsRepository } from './repositories/goals.repository.ts';
import { notebookDocument, notebookEntries } from '../domain/study/notebook.ts';
import {
  parseDueDate,
  studyDate,
  studyPeriod,
  shiftStudyPeriod,
  taskStatus,
} from '../domain/study/study.ts';

test('dates use the school day, strict two-digit years and Monday weeks', () => {
  assert.equal(parseDueDate('29/02/24'), '2024-02-29');
  assert.equal(parseDueDate('28/11/26'), '2026-11-28');
  assert.equal(parseDueDate(' '), null);
  for (const invalid of [
    '29/02/26',
    '31/04/26',
    '00/03/26',
    '01/13/26',
    '1/03/26',
  ])
    assert.throws(() => parseDueDate(invalid), /dd\/mm\/yy/);
  assert.equal(studyDate('2026-11-28T16:59:59Z'), '2026-11-28');
  assert.equal(studyDate('2026-11-28T17:00:00Z'), '2026-11-29');
  assert.deepEqual(studyPeriod('2026-11-29', 'week'), {
    from: '2026-11-23',
    to: '2026-11-29',
  });
  assert.equal(shiftStudyPeriod('2026-01-31', 'month', 1), '2026-02-01');
});

test('upgrades an existing database, protects writes and restores new and historical backups', async () => {
  const legacy = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('myuit_local_v1', 1);
    request.onupgradeneeded = () => {
      for (const name of [
        'profile',
        'preferences',
        'academic_plans',
        'registration_plans',
        'timetable_imports',
        'events',
        'goals',
      ])
        request.result.createObjectStore(name, { keyPath: 'id' });
      request
        .transaction!.objectStore('preferences')
        .put({ id: 'settings', appearance: 'dark' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  legacy.close();
  assert.deepEqual(await StudyRepository.tasks(), []);
  assert.equal(
    (await LocalDatabase.get<{ appearance: string }>('preferences', 'settings'))
      ?.appearance,
    'dark',
  );
  const oldBackup = await BackupService.exportBackupObject();
  oldBackup.schemaVersion = 1;
  delete oldBackup.data.studyTasks;
  delete oldBackup.data.studyNotes;
  assert.throws(() =>
    StudyRepository.createTask({ title: ' ', kind: 'task', dueDate: null }),
  );
  assert.throws(() =>
    StudyRepository.createTask({
      title: 'Thiếu hạn',
      kind: 'deadline',
      dueDate: null,
    }),
  );
  const undated = await StudyRepository.createTask({
    title: ' Đọc bài ',
    kind: 'task',
    dueDate: null,
  });
  assert.equal(undated.title, 'Đọc bài');
  assert.equal(taskStatus(undated, '2099-12-31'), 'active');
  const task = await StudyRepository.createTask({
    title: 'Nộp báo cáo',
    kind: 'deadline',
    dueDate: '2026-11-28',
  });
  assert.equal(task.progress, 0);
  assert.equal(taskStatus(task, '2026-11-28'), 'active');
  assert.equal(taskStatus(task, '2026-11-29'), 'overdue');
  await assert.rejects(
    StudyRepository.changeTask(task, { type: 'progress', progress: 100 }),
  );
  const progressed = (await StudyRepository.changeTask(task, {
    type: 'progress',
    progress: 99,
  }))!;
  assert.equal(progressed.completedAt, null);
  await assert.rejects(
    StudyRepository.changeTask(task, { type: 'delete' }),
    /đã thay đổi/,
  );
  const completed = (await StudyRepository.changeTask(progressed, {
    type: 'complete',
  }))!;
  assert.equal(completed.progress, 100);
  assert.equal(taskStatus(completed, '2026-11-29'), 'completed');
  const reopened = (await StudyRepository.changeTask(completed, {
    type: 'reopen',
  }))!;
  assert.equal(reopened.progress, 99);
  assert.equal(taskStatus(reopened, '2026-11-29'), 'overdue');
  const withNote = (await StudyRepository.changeTask(reopened, {
    type: 'note',
    note: 'Nhận xét\nThêm biểu đồ',
  }))!;
  const edited = (await StudyRepository.changeTask(withNote, {
    type: 'note',
    note: 'Đã sửa\nThêm biểu đồ',
  }))!;
  assert.equal(edited.noteCreatedAt, withNote.noteCreatedAt);
  await assert.rejects(StudyRepository.saveNote('Ghi chú', '   '));
  const personal = await StudyRepository.saveNote(
    'Hàm đệ quy',
    'Tiếng Việt\n- Danh sách',
  );
  const personalEdit = await StudyRepository.saveNote(
    personal.title,
    personal.content + '\nDòng 3',
    personal,
  );
  assert.equal(personalEdit.createdAt, personal.createdAt);
  const goal = await GoalsRepository.saveGoal({
    id: 'goal',
    title: 'Ôn tiếng Anh',
    startDate: '2026-11-22',
    endDate: '2026-11-30',
    status: 'active',
    description: '',
    color: 'blue',
    reminder: false,
    entries: [
      { date: '2026-11-23', checkedIn: true, note: 'Ôn từ mới', rating: null },
      { date: '2026-11-24', checkedIn: true, note: '', rating: null },
    ],
  });
  const entries = notebookEntries([personalEdit], [edited, undated], [goal]);
  assert.equal(entries.length, 3);
  assert.ok(entries.some((entry) => entry.id === 'goal:goal:2026-11-23'));
  assert.ok(entries.some((entry) => entry.id === `task:${task.id}`));
  const txt = notebookDocument(entries, 'txt', 'Tuần');
  assert.ok(txt.startsWith('\uFEFF'));
  assert.match(txt, /Nguồn: Mục tiêu/);
  const md = notebookDocument(
    entries.filter((entry) => entry.source === 'personal'),
    'md',
    'Ngày',
  );
  assert.match(md, /## Hàm đệ quy/);
  assert.ok(md.includes('Tiếng Việt\n- Danh sách\nDòng 3'));
  assert.ok(!md.includes('Ôn từ mới'));
  const backup = await BackupService.exportBackupObject();
  const backupTxt = await BackupService.exportTxtBackup();
  assert.equal(backup.data.studyTasks?.length, 2);
  assert.equal(backup.data.studyNotes?.length, 1);
  assert.ok(BackupService.validateBackup(backupTxt).valid);
  const invalid = structuredClone(backup);
  invalid.data.studyTasks![0]!.progress = 100;
  assert.equal((await BackupService.restoreBackup(invalid)).success, false);
  assert.equal((await StudyRepository.notes()).length, 1);
  assert.equal((await BackupService.restoreBackup(oldBackup)).success, true);
  assert.equal((await StudyRepository.notes()).length, 1);
  await LocalDatabase.clearAll();
  assert.equal((await BackupService.restoreBackup(backup)).success, true);
  assert.deepEqual(await StudyRepository.notes(), [personalEdit]);
  assert.equal(
    (await StudyRepository.tasks()).find((row) => row.id === task.id)?.note,
    edited.note,
  );
  assert.equal((await GoalsRepository.getGoals()).length, 1);
  await StudyRepository.changeTask(edited, { type: 'delete' });
  assert.equal(
    notebookEntries(
      await StudyRepository.notes(),
      await StudyRepository.tasks(),
      await GoalsRepository.getGoals(),
    ).length,
    2,
  );
});
