'use client';
import { useEffect, useId, useState } from 'react';
import { useApp } from './app-provider';
import { PageHeading, Modal, ValidatedForm } from './ui';
import { api } from '@/lib/api';
import { type Preferences } from '../../../backend/src/academic/semester-plan.rules';
import { type WorkspaceResponse } from './semester-planner';
import './semester-planner.css';
import { useAppearance } from './appearance-provider';
import { setAppearance, type Appearance } from '@/lib/appearance';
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
  const {
    displayName,
    academicProfile,
    saveSettings,
    mode,
    user,
    preferences,
    setDemoPreferences,
    reload,
    notify,
    logout,
    resetDemo,
  } = useApp();
  const [name, setName] = useState(displayName),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const [workspace, setWorkspace] = useState<WorkspaceResponse | null>(null),
    [retry, setRetry] = useState(0);
  const [privateReport, setPrivateReport] = useState(true),
    [deleting, setDeleting] = useState(false),
    [confirmation, setConfirmation] = useState(''),
    [password, setPassword] = useState('');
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
      else {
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
  async function download(
    scope: 'all' | 'academic' | 'goals',
    format: 'json' | 'csv' | 'md',
  ) {
    await run(async () => {
      const response = await fetch(
        `/api/v1/users/me/export?scope=${scope}&format=${format}&private=${privateReport}`,
        { credentials: 'include', cache: 'no-store' },
      );
      if (!response.ok)
        throw new Error(
          'Không thể xuất dữ liệu. Kiểm tra phiên đăng nhập rồi thử lại.',
        );
      const url = URL.createObjectURL(await response.blob()),
        a = document.createElement('a');
      a.href = url;
      a.download = `myuit-${scope}.${format}`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  return (
    <>
      <PageHeading
        eyebrow="KHÔNG GIAN CỦA BẠN"
        title="Cài đặt"
        description="Tùy chọn, bản sao dữ liệu và quyền kiểm soát thông tin cá nhân."
      />
      <section className="panel live-panel form-stack">
        <h2>Giao diện</h2>
        <label>
          Chế độ hiển thị
          <select
            value={appearance}
            onChange={(event) =>
              setAppearance(event.target.value as Appearance)
            }
            aria-describedby="appearance-help"
          >
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
            <option value="system">Theo hệ thống</option>
          </select>
        </label>
        <p id="appearance-help" className="field-help">
          Lưu trên trình duyệt này, áp dụng cả khi đăng xuất. Theo hệ thống tự
          đổi khi thiết bị chuyển giao diện sáng hoặc tối.
        </p>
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
      <section className="panel live-panel form-stack">
        <h2>Thông báo và tùy chọn</h2>
        <p className="field-help">
          Nhắc chỉ xuất hiện trong Tổng quan khi mở ứng dụng. Chưa hỗ trợ thông
          báo nền, push hoặc email.
          {mode === 'demo' ? ' Tùy chọn mẫu chỉ giữ trong phiên.' : ''}
        </p>
        <Toggle
          label="Nhắc lịch và sự kiện"
          description="Hiện lời nhắc khi hôm nay còn lịch sắp tới."
          checked={preferences.calendarReminder}
          disabled={pending || (mode === 'api' && !workspace)}
          onChange={() => toggle('calendarReminder')}
        />
        <Toggle
          label="Nhắc check-in mục tiêu"
          description="Nhắc mục tiêu đã bật nhắc riêng và chưa điểm danh hôm nay."
          checked={preferences.goalReminder}
          disabled={pending || (mode === 'api' && !workspace)}
          onChange={() => toggle('goalReminder')}
        />
        <Toggle
          label="Nhắc mục tiêu gần đến hạn"
          description="Hiện lời nhắc mục tiêu đang học đến hạn trong ba ngày."
          checked={preferences.deadlineReminder}
          disabled={pending || (mode === 'api' && !workspace)}
          onChange={() => toggle('deadlineReminder')}
        />
        <Toggle
          label="Giảm hiệu ứng chuyển động"
          description="Giảm chuyển động và hiệu ứng chuyển tiếp trong ứng dụng."
          checked={preferences.reducedMotion}
          disabled={pending || (mode === 'api' && !workspace)}
          onChange={() => toggle('reducedMotion')}
        />
        <ValidatedForm
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void saveSettings(name.trim(), academicProfile);
          }}
        >
          <label>
            Tên hiển thị
            <input
              required
              maxLength={60}
              pattern=".*\S.*"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <p className="field-help">
            {user?.email} · {user?.timezone ?? 'Asia/Ho_Chi_Minh'}
          </p>
          <button className="button secondary">Lưu tên hiển thị</button>
        </ValidatedForm>
      </section>
      <section className="panel live-panel form-stack">
        <h2>Xuất dữ liệu</h2>
        <p>
          Lưu bản sao để đọc hoặc tự gửi cho công cụ phân tích bạn chọn. MyUIT
          không gửi báo cáo cho dịch vụ AI.
        </p>
        <Toggle
          label="Ẩn thông tin định danh trong báo cáo"
          description="Bỏ email và định danh tài khoản khỏi báo cáo mục tiêu, học tập. Ghi chú tự viết có thể vẫn chứa thông tin cá nhân; hãy đọc lại trước khi chia sẻ."
          checked={privateReport}
          disabled={pending}
          onChange={() => setPrivateReport((v) => !v)}
        />
        <p className="field-help">
          Bản sao toàn bộ là JSON, gồm định danh và liên kết để bảo toàn dữ
          liệu. CSV/Markdown phù hợp để đọc; chưa có chức năng khôi phục tự động
          từ bản sao.
        </p>
        {mode === 'demo' && (
          <p>
            Đăng nhập chế độ tài khoản để xuất dữ liệu đã lưu. Dữ liệu mẫu không
            phải hồ sơ cá nhân.
          </p>
        )}
        <button
          className="button secondary"
          disabled={mode !== 'api' || pending}
          onClick={() => download('all', 'json')}
        >
          Xuất toàn bộ dữ liệu
        </button>
        <div className="form-actions">
          <button
            className="button secondary"
            disabled={mode !== 'api' || pending}
            onClick={() => download('goals', 'md')}
          >
            Xuất dữ liệu mục tiêu học tập
          </button>
          <button
            className="button secondary"
            disabled={mode !== 'api' || pending}
            onClick={() => download('goals', 'csv')}
          >
            Mục tiêu · CSV
          </button>
        </div>
        <div className="form-actions">
          <button
            className="button secondary"
            disabled={mode !== 'api' || pending}
            onClick={() => download('academic', 'md')}
          >
            Xuất bảng điểm và phân tích
          </button>
          <button
            className="button secondary"
            disabled={mode !== 'api' || pending}
            onClick={() => download('academic', 'csv')}
          >
            Bảng điểm · CSV
          </button>
        </div>
      </section>
      <section className="panel live-panel form-stack">
        <h2>Xóa dữ liệu · Không thể hoàn tác</h2>
        <p>
          Xóa lịch, phương án và xác nhận cá nhân, tệp thời khóa biểu đã nhập,
          mục tiêu, nhật ký, hồ sơ, kết quả và tùy chọn. Tài khoản đăng nhập và
          danh mục dùng chung được giữ. Hãy xuất bản sao trước khi xóa.
        </p>
        <button
          className="button danger-text"
          disabled={mode !== 'api' || pending}
          onClick={() => {
            setConfirmation('');
            setPassword('');
            setDeleting(true);
          }}
        >
          Xóa toàn bộ dữ liệu cá nhân
        </button>
        {mode === 'demo' && (
          <button
            className="button secondary"
            onClick={() => {
              if (window.confirm('Khôi phục dữ liệu mẫu trong phiên?'))
                resetDemo();
            }}
          >
            Khôi phục dữ liệu mẫu
          </button>
        )}
      </section>
      {mode === 'api' && (
        <button className="button secondary" onClick={() => logout()}>
          Đăng xuất
        </button>
      )}
      <Modal
        open={deleting}
        pending={pending}
        onOpenChange={(open) => {
          if (!pending) setDeleting(open);
        }}
        title="Xóa toàn bộ dữ liệu cá nhân?"
        description="Không thể hoàn tác. Mọi lịch, phương án, xác nhận, mục tiêu, nhật ký, kế hoạch và kết quả cá nhân sẽ bị xóa. Tài khoản và danh mục chung vẫn còn. Nên xuất bản sao trước."
      >
        <ValidatedForm
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await api('/users/me/personal-data', 'DELETE', {
                confirmation,
                password,
              });
              setDeleting(false);
              setPassword('');
              setWorkspace(null);
              await reload();
              setRetry((v) => v + 1);
              notify('Đã xóa dữ liệu cá nhân. Tài khoản vẫn được giữ.');
            });
          }}
        >
          <label>
            Nhập XÓA DỮ LIỆU
            <input
              required
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              autoComplete="off"
            />
          </label>
          <label>
            Mật khẩu xác nhận
            <input
              required
              type="password"
              autoComplete="current-password"
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
              disabled={pending || confirmation !== 'XÓA DỮ LIỆU' || !password}
            >
              Xác nhận xóa dữ liệu
            </button>
          </div>
        </ValidatedForm>
      </Modal>
    </>
  );
}
