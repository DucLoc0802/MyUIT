'use client';
import { useState } from 'react';
import { BackupService } from '@/lib/backup';
import { MAX_BACKUP_BYTES } from '@/lib/backup-validation';
import { PreferencesRepository } from '@/local-db/repositories/preferences.repository.ts';
import { setAppearance } from '@/shell/theme/appearance';

export function StorageRecovery({
  onReload,
  onError,
}: {
  onReload: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  async function run(action: () => Promise<void>) {
    setPending(true);
    try {
      await action();
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Không thể mở dữ liệu.');
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="empty-state" aria-label="Khôi phục bộ nhớ">
      <p>Chưa mở được đầy đủ dữ liệu cục bộ. Dữ liệu cũ chưa bị thay đổi.</p>
      <p>
        Xuất bản sao lưu để giữ các bản ghi hiện có trước khi kiểm tra lỗi. Bạn
        cũng có thể chọn một bản sao lưu hợp lệ để khôi phục.
      </p>
      <button
        className="button primary"
        disabled={pending}
        onClick={() => void run(onReload)}
      >
        Thử mở lại dữ liệu
      </button>
      <button
        className="button secondary"
        disabled={pending}
        onClick={() =>
          void run(async () => {
            await BackupService.downloadBackupFile('json');
          })
        }
      >
        Xuất dữ liệu để khôi phục
      </button>
      <label>
        Chọn bản sao lưu để khôi phục
        <input
          type="file"
          accept=".json,.txt"
          disabled={pending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            void run(async () => {
              if (file.size > MAX_BACKUP_BYTES * 1.5)
                throw new Error('Tệp sao lưu vượt giới hạn cho phép.');
              const validation = BackupService.validateBackup(
                await file.text(),
              );
              if (!validation.valid || !validation.payload)
                throw new Error(validation.errors.join('; '));
              const summary = validation.summary;
              if (
                !window.confirm(
                  `Khôi phục ${summary?.attemptsCount ?? 0} môn học, ${summary?.registrationPlansCount ?? 0} phương án, ${summary?.eventsCount ?? 0} sự kiện, ${summary?.goalsCount ?? 0} mục tiêu${summary?.studyTasksCount !== undefined ? `, ${summary.studyTasksCount} công việc` : ''}${summary?.studyNotesCount !== undefined ? `, ${summary.studyNotesCount} ghi chú cá nhân` : ''}? Dữ liệu thuộc các mục có trong bản sao lưu sẽ được thay thế.`,
                )
              )
                return;
              const result = await BackupService.restoreBackup(
                validation.payload,
              );
              if (!result.success)
                throw new Error(
                  result.errors?.join('; ') ?? 'Không khôi phục được dữ liệu.',
                );
              setAppearance(
                (await PreferencesRepository.getPreferences()).appearance,
              );
              await onReload();
            });
          }}
        />
      </label>
    </section>
  );
}
