'use client';
import { GuideTrigger } from '@/components/ui/guides/guide-trigger';
import type { RegistrationWorkspaceState } from '@/features/registration/hooks/useRegistrationWorkspace';
import { Upload } from 'lucide-react';
import Link from 'next/link';
type Props = Pick<
  RegistrationWorkspaceState,
  | 'title'
  | 'busy'
  | 'activePlan'
  | 'setPlanId'
  | 'setTitle'
  | 'setDirty'
  | 'source'
  | 'imported'
  | 'importSummary'
  | 'setImportOpen'
  | 'dirty'
  | 'setSource'
  | 'setCodes'
  | 'setSearch'
  | 'setFilter'
  | 'setSelectedOnly'
  | 'setExpanded'
>;
export function RegistrationToolbar({
  title,
  busy,
  activePlan,
  setPlanId,
  setTitle,
  setDirty,
  source,
  imported,
  importSummary,
  setImportOpen,
  dirty,
  setSource,
  setCodes,
  setSearch,
  setFilter,
  setSelectedOnly,
  setExpanded,
}: Props) {
  return (
    <>
      <div className="planner-controls">
        <header className="planner-toolbar">
          <div>
            <Link href="/calendar" className="text-link">
              ← Lịch của tôi
            </Link>
            <h1>Đăng ký học phần</h1>
          </div>
          <GuideTrigger guide="registration" />
        </header>
        <div className="planner-source-bar">
          <label>
            Tên kế hoạch
            <input
              value={title}
              disabled={busy}
              maxLength={120}
              onChange={(e) => {
                if (
                  activePlan?.registeredCodes?.length ||
                  activePlan?.confirmed
                )
                  setPlanId(null);
                setTitle(e.target.value);
                setDirty(true);
              }}
            />
          </label>
          <div className="planner-source-info">
            <strong>
              {source === 'calendar'
                ? 'Phương án cũ · Lịch cá nhân'
                : imported
                  ? `HK ${imported.sections[0]?.semester || '—'} · Năm học ${imported.sections[0]?.academicYear || '—'}`
                  : 'Chưa nhập thời khóa biểu'}
            </strong>
            <span
              title={source === 'imported' ? imported?.fileName : undefined}
            >
              {source === 'calendar'
                ? 'Đang xem nguồn của phương án cũ; lịch cá nhân vẫn được giữ.'
                : imported
                  ? `${imported.fileName} · ${imported.sections.length.toLocaleString('vi')} lớp`
                  : 'Nhập tệp UIT để bắt đầu chọn lớp.'}
            </span>
            {source === 'imported' &&
              imported?.localSource &&
              importSummary && (
                <span>
                  {importSummary.courses} môn · {importSummary.warnings} lớp có
                  cảnh báo · Danh mục đã lưu trên thiết bị
                </span>
              )}
          </div>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => setImportOpen(true)}
          >
            <Upload size={15} />
            {imported ? 'Đổi tệp' : 'Nhập tệp UIT'}
          </button>
          {source === 'calendar' && imported && (
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => {
                if (
                  dirty &&
                  !window.confirm(
                    'Đổi nguồn sẽ thay bản nháp chưa lưu. Tiếp tục?',
                  )
                )
                  return;
                setSource('imported');
                setCodes([]);
                setPlanId(null);
                setTitle('Phương án mới');
                setDirty(false);
                setSearch('');
                setFilter('all');
                setSelectedOnly(false);
                setExpanded({});
              }}
            >
              Lập phương án từ tệp UIT
            </button>
          )}
        </div>
      </div>
    </>
  );
}
