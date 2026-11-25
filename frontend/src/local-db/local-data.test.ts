import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { LocalDatabase } from './database.ts';
import { ImportsRepository } from './repositories/imports.repository.ts';
import { RegistrationRepository } from './repositories/registration.repository.ts';
import { confirmationOptions } from '../domain/registration-plans/confirmation-options.ts';
import type { SavedPlan, PlannerSection } from '../domain/registration-plans/registration-planner.ts';
import type { LocalRegistrationPlan } from './types.ts';
import { GoalsRepository } from './repositories/goals.repository.ts';
import { ProfileRepository } from './repositories/profile.repository.ts';
import { AcademicRepository } from './repositories/academic.repository.ts';
import { emptyPlan } from '../domain/academic/semester-plan.rules.ts';
import { BackupService } from '../lib/backup.ts';
import { expandLocalCalendar } from '../domain/calendar/local-calendar.ts';
export const syntheticSections: PlannerSection[] = [
  'SYN001.R11',
  'SYN001.R11.1',
].map((code, index) => ({
  code,
  courseCode: 'SYN001',
  name: 'Synthetic persistence fixture',
  format: index ? 'HT1' : 'LT',
  theoryCode: index ? 'SYN001.R11' : '',
  credits: index ? '1' : '3',
  lecturer: '',
  semester: '1',
  academicYear: '2026',
  startDate: '2026-09-07',
  endDate: '2026-10-10',
  weekInterval: 1,
  scheduleStatus: 'fixed',
  issues: [],
  raw: { HTGD: index ? 'HT1' : 'LT', 'MA LOP LT': index ? 'SYN001.R11' : '' },
  meetings: [
    {
      weekday: index ? 3 : 2,
      periods: [1, 2],
      start: '07:30',
      end: '09:00',
      location: 'Synthetic room',
    },
  ],
}));
beforeEach(async () => {
  await LocalDatabase.clearAll();
});
async function seed() {
  await ImportsRepository.saveImport({
    id: 'fixture-import',
    fileName: 'synthetic.xlsx',
    importedAt: new Date().toISOString(),
    sections: syntheticSections,
  });
  return RegistrationRepository.savePlan({
    id: 'fixture-plan',
    name: 'Synthetic plan',
    source: 'imported',
    importId: 'fixture-import',
    selectedCodes: syntheticSections.map((s) => s.code),
    sections: [],
  });
}
test('registration save commits complete stable snapshots; reload projection repairs legacy empty sections without writing over records', async () => {
  const saved = await seed();
  assert.equal(saved.title, 'Synthetic plan');
  assert.equal(saved.sections?.length, 2);
  const raw = await LocalDatabase.get<LocalRegistrationPlan>(
    'registration_plans',
    saved.id,
  );
  assert.deepEqual(raw?.selectedCodes, ['SYN001.R11', 'SYN001.R11.1']);
  const hydrated = await RegistrationRepository.getPlan(saved.id);
  assert.equal(
    confirmationOptions(syntheticSections, hydrated as SavedPlan).filter(
      (g) => g.valid,
    ).length,
    1,
  );
  await LocalDatabase.put('registration_plans', {
    ...raw!,
    title: undefined,
    sections: [],
  });
  assert.equal(
    (await RegistrationRepository.getPlan(saved.id))?.sections?.length,
    2,
  );
  assert.deepEqual(
    (
      await LocalDatabase.get<LocalRegistrationPlan>(
        'registration_plans',
        saved.id,
      )
    )?.sections,
    [],
  );
  await assert.rejects(
    RegistrationRepository.savePlan({ ...saved, selectedCodes: [] }),
    /rỗng/,
  );
  assert.equal(
    (await RegistrationRepository.getPlan(saved.id))?.selectedCodes.length,
    2,
  );
});
test('aborted multi-store transaction rolls back every write and sends no success notification', async () => {
  await seed();
  await assert.rejects(
    LocalDatabase.transaction(
      ['registration_plans', 'events'],
      'readwrite',
      async (tx) => {
        await tx.delete('registration_plans', 'fixture-plan');
        await tx.put('events', { id: 'partial' });
        throw new Error('injected failure');
      },
    ),
    /injected/,
  );
  assert.ok(await RegistrationRepository.getPlan('fixture-plan'));
  assert.equal(await LocalDatabase.get('events', 'partial'), null);
});
test('quota/storage errors reject instead of reporting a volatile successful save', async () => {
  await seed();
  const original = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () {
    throw new DOMException('synthetic quota failure', 'QuotaExceededError');
  };
  try {
    await assert.rejects(
      RegistrationRepository.savePlan({
        ...(await RegistrationRepository.getPlan('fixture-plan'))!,
        title: 'must not save',
      }),
      { name: 'QuotaExceededError' },
    );
  } finally {
    IDBObjectStore.prototype.put = original;
  }
  assert.equal(
    (await RegistrationRepository.getPlan('fixture-plan'))?.title,
    'Synthetic plan',
  );
});

test('catalog identity ignores JSON object key order but rejects changed content', async () => {
  await seed();
  const sections = syntheticSections.map((s) => ({
    ...s,
    raw: Object.fromEntries(Object.entries(s.raw!).reverse()),
  }));
  assert.equal(
    (
      await ImportsRepository.saveImport({
        id: 'new-id',
        fileName: 'same.xlsx',
        importedAt: new Date().toISOString(),
        sections,
      })
    ).id,
    'fixture-import',
  );
  await assert.rejects(
    ImportsRepository.saveImport({
      id: 'fixture-import',
      fileName: 'changed.xlsx',
      importedAt: new Date().toISOString(),
      sections: sections.map((s) => ({ ...s, name: 'changed' })),
    }),
    /ghi đè/,
  );
});

test('manual class plans preview and confirm atomically without duplicating personal events', async () => {
  const event = {
    id: 'manual-class',
    title: 'Synthetic manual class',
    category: 'class' as const,
    date: '2026-10-20',
    start: '18:00',
    end: '19:00',
    location: '',
  };
  await LocalDatabase.put('events', event);
  await RegistrationRepository.savePlan({
    id: 'manual',
    name: 'Manual fixture',
    selectedCodes: [event.id],
    source: 'events',
  });
  assert.equal(
    (await RegistrationRepository.previewEvents([event.id])).occurrences.length,
    1,
  );
  await RegistrationRepository.confirmEvents('manual');
  assert.equal(
    (await RegistrationRepository.getPlan('manual'))?.confirmationSummary
      ?.confirmedGroups,
    1,
  );
  assert.equal((await LocalDatabase.getAll('events')).length, 1);
  const impact = await RegistrationRepository.impact(
    'manual',
    'revoke',
    'manual:manual',
  );
  assert.equal(impact.calendarSeries, 1);
  await RegistrationRepository.lifecycle('manual', 'revoke', {
    groupId: 'manual:manual',
    acknowledged: true,
    calendarAction: 'keep',
    expectedRevision: impact.revision,
  });
  assert.equal((await LocalDatabase.getAll('events')).length, 1);
  assert.deepEqual(
    (await RegistrationRepository.getPlan('manual'))?.registeredCodes,
    [],
  );
  assert.equal(
    (await RegistrationRepository.getPlan('manual'))?.confirmed,
    false,
  );
  await RegistrationRepository.confirmEvents('manual');
  await RegistrationRepository.lifecycle('manual', 'revoke', {
    acknowledged: true,
    calendarAction: 'remove',
  });
  assert.equal((await LocalDatabase.getAll('events')).length, 0);
  assert.equal(
    (await RegistrationRepository.getPlan('manual'))?.confirmed,
    false,
  );
  assert.equal(
    BackupService.validateBackup(await BackupService.exportBackup()).valid,
    true,
  );
  await assert.rejects(RegistrationRepository.confirmEvents('manual'), /nguồn/);
});
test('confirmation is atomic, idempotent, rejects bad groups and preserves personal/shared/cancelled events', async () => {
  const plan = await seed();
  await LocalDatabase.put('events', {
    id: 'personal',
    title: 'Synthetic personal',
    category: 'personal',
    date: '2026-09-08',
    start: '19:00',
    end: '20:00',
    location: '',
  });
  const codes = plan.selectedCodes;
  const original = IDBObjectStore.prototype.put;
  let writes = 0;
  IDBObjectStore.prototype.put = function (
    ...args: Parameters<IDBObjectStore['put']>
  ) {
    if (this.name === 'events' && ++writes === 2)
      throw new DOMException('injected event failure', 'QuotaExceededError');
    return original.apply(this, args);
  };
  try {
    await assert.rejects(
      RegistrationRepository.confirmSections(plan.id, codes, true),
      /injected/,
    );
  } finally {
    IDBObjectStore.prototype.put = original;
  }
  assert.equal((await LocalDatabase.getAll('events')).length, 1);
  assert.deepEqual(
    (await RegistrationRepository.getPlan(plan.id))?.registeredCodes,
    [],
  );
  await assert.rejects(
    RegistrationRepository.confirmSections(plan.id, [codes[1]!], true),
    /LT\/TH/,
  );
  const confirmed = await RegistrationRepository.confirmSections(
    plan.id,
    codes,
    true,
  );
  assert.equal(confirmed.createdEvents, 10);
  assert.equal(
    (await RegistrationRepository.confirmSections(plan.id, codes, true))
      .createdEvents,
    0,
  );
  await RegistrationRepository.savePlan({
    ...plan,
    id: 'second-plan',
    registeredCodes: [],
  });
  await RegistrationRepository.confirmSections('second-plan', codes, true);
  const impact = await RegistrationRepository.impact(plan.id, 'revoke');
  assert.equal(impact.sharedSeries, 10);
  await RegistrationRepository.lifecycle(plan.id, 'revoke', {
    acknowledged: true,
    calendarAction: 'remove',
    expectedRevision: impact.revision,
  });
  assert.equal((await LocalDatabase.getAll('events')).length, 11);
  const second = await RegistrationRepository.impact('second-plan', 'revoke');
  await RegistrationRepository.lifecycle('second-plan', 'revoke', {
    acknowledged: true,
    calendarAction: 'keep',
    expectedRevision: second.revision,
  });
  assert.equal((await LocalDatabase.getAll('events')).length, 11);
  await RegistrationRepository.confirmSections('second-plan', codes, true);
  const last = await RegistrationRepository.impact('second-plan', 'revoke');
  await RegistrationRepository.lifecycle('second-plan', 'revoke', {
    acknowledged: true,
    calendarAction: 'remove',
    expectedRevision: last.revision,
  });
  assert.deepEqual(
    (await LocalDatabase.getAll<{ id: string }>('events')).map((e) => e.id),
    ['personal'],
  );
  await assert.rejects(
    ImportsRepository.deleteImport('fixture-import'),
    /đang được/,
  );
});
test('concurrent check-in and journal keep both values; unchecking retains note/rating', async () => {
  await GoalsRepository.saveGoal({
    id: 'goal',
    title: 'Synthetic goal',
    description: '',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'active',
    reminder: false,
    color: 'blue',
    entries: [],
  });
  await Promise.all([
    GoalsRepository.checkIn('goal', '2026-10-21', true),
    GoalsRepository.updateJournal('goal', '2026-10-21', {
      note: 'kept',
      rating: 8,
    }),
  ]);
  assert.deepEqual((await GoalsRepository.getGoal('goal'))?.entries[0], {
    date: '2026-10-21',
    checkedIn: true,
    note: 'kept',
    rating: 8,
  });
  await GoalsRepository.checkIn('goal', '2026-10-21', false);
  assert.equal(
    (await GoalsRepository.getGoal('goal'))?.entries[0]?.note,
    'kept',
  );
});
test('academic targets/terms persist; stale writes reject rather than overwrite another tab', async () => {
  const saved = await AcademicRepository.saveAcademicPlan(
    { ...emptyPlan(), semesterCount: 10, target: 8 },
    0,
  );
  assert.equal(saved.semesterCount, 10);
  await assert.rejects(
    AcademicRepository.saveAcademicPlan(emptyPlan(), 0),
    /tab khác/,
  );
  assert.equal((await AcademicRepository.getAcademicPlan()).target, 8);
});
test('JSON/TXT round trips preserve populated links; invalid references and failed restore never replace existing data', async () => {
  const plan = await seed();
  await RegistrationRepository.confirmSections(
    plan.id,
    plan.selectedCodes,
    true,
  );
  await ProfileRepository.updateProfile({ displayName: 'Synthetic backup' });
  const json = await BackupService.exportBackup(),
    before = (await BackupService.exportBackupObject()).data;
  assert.ok((await BackupService.restoreBackup(json)).success);
  assert.deepEqual((await BackupService.exportBackupObject()).data, before);
  const txt = await BackupService.exportTxtBackup();
  assert.ok((await BackupService.restoreBackup(txt)).success);
  assert.deepEqual((await BackupService.exportBackupObject()).data, before);
  const bad = JSON.parse(json);
  bad.data.timetableImports = [];
  assert.equal((await BackupService.restoreBackup(bad)).success, false);
  const original = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (
    ...args: Parameters<IDBObjectStore['put']>
  ) {
    if (this.name === 'events')
      throw new DOMException('injected restore failure', 'QuotaExceededError');
    return original.apply(this, args);
  };
  try {
    assert.equal((await BackupService.restoreBackup(json)).success, false);
  } finally {
    IDBObjectStore.prototype.put = original;
  }
  assert.deepEqual((await BackupService.exportBackupObject()).data, before);
});
test('local recurrence uses source timezone and independent occurrence cancellation/restoration', () => {
  const event = {
    id: 'series',
    title: 'Synthetic recurring',
    category: 'personal' as const,
    date: '2026-10-05',
    start: '07:30',
    end: '08:15',
    location: '',
    weekdays: [1, 3],
    recurrenceEnd: '2026-10-18',
    exceptions: [{ date: '2026-10-07', cancelled: true }],
  };
  const result = expandLocalCalendar([event], '2026-10-05', '2026-10-18');
  assert.equal(result.items.length, 3);
  assert.equal(result.cancelledOccurrences.length, 1);
  assert.equal(result.items[0]?.startsAt, '2026-10-05T00:30:00.000Z');
});
