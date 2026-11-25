'use client';
import type { WorkspaceResponse } from '../../domain/academic/workspace.types.ts';
import { useEffect, useId, useState, useRef } from 'react';
import { useApp } from '../../shell/app-shell/app-provider';
import { PageHeading, Modal, ValidatedForm } from '../../components/ui';
import { api } from '@/lib/api';
import { type Preferences } from '../../domain/academic/semester-plan.rules.ts';
import '../academic-planner/semester-planner.css';
import { useAppearance } from '../../shell/theme/appearance-provider';
import { setAppearance, type Appearance } from '@/shell/theme/appearance';
import {
  BackupService,
  type BackupPayload,
  type ValidationResult,
} from '@/lib/backup.ts';
import { FileJson, FileText, Download, Upload } from 'lucide-react';
import { PreferencesRepository } from '@/local-db/repositories/preferences.repository.ts';
import { MAX_BACKUP_BYTES } from '@/lib/backup-validation';
import { useUpdateBlocker } from '../../shell/pwa/use-update-blocker';
import { PwaSettings } from '../../shell/pwa/pwa-client';
import { ReleaseSettings } from '../../shell/theme/release-experience';
import { SeasonalSettings } from '../../shell/theme/seasonal-provider';
import { GlassSettings } from '../../shell/glass-workspace/glass-settings';

function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  const id = useId();
  return (
    <div className="toggle-row">
      <span id={id}>
        {label}
        <small>{description}</small>
      </span>
      <button
        type="button"
        className="toggle-switch"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={onChange}
      >
        <span />
      </button>
    </div>
  );
}

export function SettingsView() {
  const appearance = useAppearance();
  const { mode, preferences, setDemoPreferences, reload, notify, resetDemo } =
    useApp();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [workspace, setWorkspace] = useState<WorkspaceResponse | null>(null);
  const [retry, setRetry] = useState(0);

  // Deletion modal state
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState('');

  // Backup & Restore states
  const [restoreText, setRestoreText] = useState('');
  const [backupNotice, setBackupNotice] = useState('');
  const [backupError, setBackupError] = useState('');
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    payload: BackupPayload;
    source: string;
    summary?: ValidationResult['summary'];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  useUpdateBlocker(pending || !!restoreText || restoreModalOpen);

  useEffect(() => {
    if (mode !== 'api') return;
    let active = true;
    api<WorkspaceResponse>('/users/me/workspace')
      .then((v) => {
        if (active) {
          setWorkspace(v);
          setError('');
        }
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [mode, retry]);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể thực hiện.');
    } finally {
      setPending(false);
    }
  }

  async function toggle(key: keyof Preferences) {
    await run(async () => {
      const next = { ...preferences, [key]: !preferences[key] };
      if (mode === 'demo') setDemoPreferences(next);
      else if (key === 'reducedMotion') {
        // Local preferences also contain appearance/layout metadata. Persist only
        // this flag instead of sending the whole record to the legacy validator.
        await PreferencesRepository.updatePreferences({
          reducedMotion: next.reducedMotion,
        });
        await reload();
      } else {
        if (!workspace) return;
        const value = await api<WorkspaceResponse>(
          '/users/me/workspace/preferences',
          'PUT',
          { revision: workspace.revision, preferences: next },
        );
        setWorkspace(value);
        await reload();
      }
      notify(
        mode === 'demo'
          ? 'Đã đổi tùy chọn trong phiên mẫu.'
          : 'Đã lưu tùy chọn.',
      );
    });
  }

  async function handleRestoreInput(text: string, sourceLabel: string) {
    setBackupNotice('');
    setBackupError('');
    const validation = BackupService.validateBackup(text);
    if (!validation.valid || !validation.payload) {
      setBackupError(
        `Dữ liệu sao lưu từ "${sourceLabel}" không hợp lệ: ${validation.errors.join('; ')}`,
      );
      return;
    }
    setPendingRestore({
      payload: validation.payload,
      source: sourceLabel,
      summary: validation.summary,
    });
    setRestoreModalOpen(true);
  }

  return (
    <>
      <PageHeading
        eyebrow="KHÔNG GIAN CỦA BẠN"
        title="Cài đặt"
        description="Tùy chọn giao diện, sao lưu phục hồi dữ liệu và kiểm soát thông tin cá nhân."
      />

      <PwaSettings />
      <GlassSettings />
      <ReleaseSettings />
      <SeasonalSettings />
      {/* Section 1: Giao diện */}
      <section className="panel live-panel form-stack">
        <h2>Giao diện</h2>
        <label>
          Chế độ hiển thị
          <select
            value={appearance}
            disabled={pending}
            onChange={(event) => {
              const value = event.target.value as Appearance;
              void run(async () => {
                await PreferencesRepository.updatePreferences({
                  appearance: value,
                });
                setAppearance(value);
              });
            }}
            aria-describedby="appearance-help"
          >
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
            <option value="system">Theo hệ thống</option>
          </select>
        </label>
        <p id="appearance-help" className="field-help">
          Lưu trên trình duyệt này. Chế độ theo hệ thống tự đổi khi thiết bị
          chuyển giao diện sáng hoặc tối.
        </p>

        <Toggle
          label="Giảm hiệu ứng chuyển động"
          description="Giảm chuyển động và hiệu ứng chuyển tiếp trong ứng dụng để tăng khả năng tiếp cận."
          checked={preferences.reducedMotion}
          disabled={pending || (mode === 'api' && !workspace)}
          onChange={() => toggle('reducedMotion')}
        />
      </section>

      {error && (
        <div role="alert" className="form-error">
          <p>{error}</p>
          <button
            className="button secondary"
            disabled={pending}
            onClick={() => setRetry((v) => v + 1)}
          >
            Tải lại cài đặt
          </button>
        </div>
      )}

      {/* Section 2: Sao lưu & Khôi phục dữ liệu */}
      <section className="panel live-panel form-stack">
        <h2>Sao lưu & Khôi phục dữ liệu</h2>
        <p>
          Dữ liệu MyUIT được lưu trên trình duyệt hiện tại. Bạn có thể xuất bản
          sao lưu để lưu trữ hoặc chuyển sang thiết bị khác.
        </p>

        {backupNotice && (
          <div className="info-callout" role="status">
            <p>{backupNotice}</p>
          </div>
        )}
        {backupError && (
          <div role="alert" className="form-error">
            <p>{backupError}</p>
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '1rem',
            marginTop: '0.5rem',
          }}
        >
          {/* Export Card 1: JSON */}
          <div
            style={{
              padding: '1.1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--panel-subtle, rgba(0, 0, 0, 0.02))',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: 'var(--brand)',
              }}
            >
              <FileJson size={20} />
              <strong style={{ fontSize: '1rem' }}>Bản sao lưu JSON</strong>
            </div>
            <p
              className="field-help"
              style={{ margin: 0, flexGrow: 1, lineHeight: '1.4' }}
            >
              Tệp .json chuẩn, có cấu trúc chi tiết, dễ đọc và phù hợp để lưu
              trữ lâu dài trên máy tính.
            </p>
            <button
              type="button"
              className="button primary"
              disabled={pending}
              onClick={async () => {
                await run(async () => {
                  setBackupNotice('');
                  setBackupError('');
                  await BackupService.downloadBackupFile('json');
                  setBackupNotice(
                    'Đã tải xuống tệp sao lưu dữ liệu (.json) thành công.',
                  );
                  notify('Đã tải tệp sao lưu JSON.');
                });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
              }}
            >
              <Download size={16} />
              Tải dữ liệu JSON
            </button>
          </div>

          {/* Export Card 2: TXT */}
          <div
            style={{
              padding: '1.1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--panel-subtle, rgba(0, 0, 0, 0.02))',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: 'var(--brand)',
              }}
            >
              <FileText size={20} />
              <strong style={{ fontSize: '1rem' }}>Mã sao lưu TXT</strong>
            </div>
            <p
              className="field-help"
              style={{ margin: 0, flexGrow: 1, lineHeight: '1.4' }}
            >
              Tệp văn bản .txt mã hóa (MYUIT-BACKUP-V1), gọn gàng và thuận tiện
              để chuyển dữ liệu qua tin nhắn hoặc ghi chú.
            </p>
            <button
              type="button"
              className="button secondary"
              disabled={pending}
              onClick={async () => {
                await run(async () => {
                  setBackupNotice('');
                  setBackupError('');
                  await BackupService.downloadBackupFile('txt');
                  setBackupNotice(
                    'Đã tải xuống tệp mã sao lưu (.txt) thành công.',
                  );
                  notify('Đã tải mã sao lưu TXT.');
                });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
              }}
            >
              <Download size={16} />
              Tải mã sao lưu TXT
            </button>
          </div>
        </div>

        {/* Restore Section */}
        <div
          style={{
            marginTop: '1.5rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid var(--border)',
          }}
        >
          <h3>Khôi phục dữ liệu</h3>
          <p className="field-help" style={{ marginBottom: '0.75rem' }}>
            Khôi phục toàn bộ không gian học tập từ tệp sao lưu (.json hoặc
            .txt) hoặc dán trực tiếp mã sao lưu.
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'center',
            }}
          >
            <button
              type="button"
              className="button secondary"
              disabled={pending}
              onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <Upload size={16} />
              Chọn tệp sao lưu (.json, .txt)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,application/json,text/plain"
              style={{ display: 'none' }}
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                event.target.value = '';
                await run(async () => {
                  if (file.size > MAX_BACKUP_BYTES * 1.5)
                    throw new Error('Tệp sao lưu vượt giới hạn cho phép.');
                  await handleRestoreInput(await file.text(), file.name);
                });
              }}
            />
          </div>

          <details style={{ marginTop: '1rem' }}>
            <summary
              style={{
                cursor: 'pointer',
                fontWeight: 500,
                color: 'var(--brand)',
              }}
            >
              Hoặc dán trực tiếp nội dung mã sao lưu
            </summary>
            <div
              style={{
                marginTop: '0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <textarea
                rows={4}
                placeholder="Dán nội dung JSON hoặc mã TXT (MYUIT-BACKUP-V1:...) vào đây..."
                value={restoreText}
                onChange={(e) => setRestoreText(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}
              />
              <div>
                <button
                  type="button"
                  className="button secondary"
                  disabled={pending || !restoreText.trim()}
                  onClick={async () => {
                    await handleRestoreInput(
                      restoreText.trim(),
                      'Mã sao lưu đã dán',
                    );
                  }}
                >
                  Khôi phục từ mã dán
                </button>
              </div>
            </div>
          </details>
        </div>
      </section>

      {/* Section 3: Xóa dữ liệu */}
      <section className="panel live-panel form-stack">
        <h2>Xóa dữ liệu · Không thể hoàn tác</h2>
        <p>
          Xóa lịch, phương án đăng ký, tệp thời khóa biểu đã nhập, mục tiêu,
          nhật ký, hồ sơ và kế hoạch học tập khỏi trình duyệt này. Hãy xuất bản
          sao lưu trước khi xóa nếu bạn muốn lưu lại dữ liệu.
        </p>
        <div>
          <button
            className="button danger-text"
            disabled={pending}
            onClick={() => {
              setConfirmation('');
              setDeleting(true);
            }}
          >
            Xóa toàn bộ dữ liệu cá nhân
          </button>
        </div>
        {mode === 'demo' && (
          <div>
            <button
              className="button secondary"
              onClick={() => {
                if (window.confirm('Khôi phục dữ liệu mẫu trong phiên?'))
                  resetDemo();
              }}
            >
              Khôi phục dữ liệu mẫu
            </button>
          </div>
        )}
      </section>

      {/* Confirmation Modal for Restore */}
      <Modal
        open={restoreModalOpen}
        pending={pending}
        onOpenChange={(open) => {
          if (!pending) setRestoreModalOpen(open);
        }}
        title="Xác nhận khôi phục dữ liệu?"
        description="Thao tác này sẽ ghi đè và thay thế toàn bộ dữ liệu hiện có trên trình duyệt bằng dữ liệu từ bản sao lưu."
      >
        <div className="form-stack">
          <div
            className="panel"
            style={{
              padding: '0.85rem 1rem',
              backgroundColor: 'var(--panel-subtle, rgba(0, 0, 0, 0.02))',
              border: '1px solid var(--border)',
            }}
          >
            <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>
              Nội dung từ bản sao lưu ({pendingRestore?.source}):
            </p>
            <ul
              style={{
                margin: 0,
                paddingLeft: '1.25rem',
                lineHeight: '1.7',
              }}
            >
              <li>
                Hồ sơ:{' '}
                <strong>
                  {pendingRestore?.summary?.profileName || 'Sinh viên UIT'}
                </strong>
              </li>
              <li>
                Kế hoạch học tập:{' '}
                <strong>{pendingRestore?.summary?.attemptsCount ?? 0}</strong>{' '}
                môn học
              </li>
              <li>
                Phương án đăng ký:{' '}
                <strong>
                  {pendingRestore?.summary?.registrationPlansCount ?? 0}
                </strong>{' '}
                phương án
              </li>
              <li>
                Thời khóa biểu & Sự kiện:{' '}
                <strong>{pendingRestore?.summary?.eventsCount ?? 0}</strong> sự
                kiện
              </li>
              <li>
                Mục tiêu học tập:{' '}
                <strong>{pendingRestore?.summary?.goalsCount ?? 0}</strong> mục
                tiêu
              </li>
              {pendingRestore?.summary?.studyTasksCount !== undefined && (
                <li>Công việc: <strong>{pendingRestore.summary.studyTasksCount}</strong></li>
              )}
              {pendingRestore?.summary?.studyNotesCount !== undefined && (
                <li>Ghi chú cá nhân: <strong>{pendingRestore.summary.studyNotesCount}</strong></li>
              )}
            </ul>
          </div>

          <p className="field-help" style={{ color: 'var(--danger)' }}>
            Dữ liệu thuộc các mục có trong bản sao lưu sẽ được thay thế.
            Hãy xuất một bản sao lưu trước nếu cần giữ dữ liệu hiện tại.
          </p>

          <div className="form-actions">
            <button
              type="button"
              className="button secondary"
              disabled={pending}
              onClick={() => setRestoreModalOpen(false)}
            >
              Hủy
            </button>
            <button
              type="button"
              className="button danger-text"
              disabled={pending}
              onClick={async () => {
                if (!pendingRestore?.payload) return;
                await run(async () => {
                  const res = await BackupService.restoreBackup(
                    pendingRestore.payload,
                  );
                  if (!res.success) {
                    setBackupError(
                      `Lỗi khi khôi phục dữ liệu: ${res.errors?.join('; ')}`,
                    );
                    setRestoreModalOpen(false);
                    return;
                  }
                  setRestoreModalOpen(false);
                  setPendingRestore(null);
                  setRestoreText('');
                  await reload();
                  setAppearance(
                    (await PreferencesRepository.getPreferences()).appearance,
                  );
                  setRetry((v) => v + 1);
                  setBackupNotice(
                    'Khôi phục dữ liệu thành công! Đã làm mới không gian làm việc.',
                  );
                  notify('Khôi phục dữ liệu thành công.');
                });
              }}
            >
              Xác nhận khôi phục (Ghi đè)
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirmation Modal for Clear Data */}
      <Modal
        open={deleting}
        pending={pending}
        onOpenChange={(open) => {
          if (!pending) setDeleting(open);
        }}
        title="Xóa toàn bộ dữ liệu cá nhân?"
        description="Không thể hoàn tác. Mọi lịch học, phương án, mục tiêu, nhật ký, kế hoạch và hồ sơ trên thiết bị này sẽ bị xóa sạch."
      >
        <ValidatedForm
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await api('/users/me/personal-data', 'DELETE');
              setDeleting(false);
              setConfirmation('');
              setWorkspace(null);
              await reload();
              setRetry((v) => v + 1);
              notify('Đã xóa toàn bộ dữ liệu cục bộ.');
            });
          }}
        >
          <label>
            Nhập XÓA DỮ LIỆU để xác nhận
            <input
              required
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              autoComplete="off"
            />
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button secondary"
              disabled={pending}
              onClick={() => setDeleting(false)}
            >
              Hủy
            </button>
            <button
              className="button danger-text"
              disabled={pending || confirmation !== 'XÓA DỮ LIỆU'}
            >
              Xác nhận xóa dữ liệu
            </button>
          </div>
        </ValidatedForm>
      </Modal>
    </>
  );
}
