'use client';
import { useEffect, useId, useState, type ReactNode } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';
import { api } from '@/lib/api';
import { useApp } from '../../shell/app-shell/app-provider';
import { ValidatedForm } from '../../components/ui';
import {
  matchingPrograms,
  semesterOptions,
  type AcademicOptions,
  type ProfileSelection,
} from '../../domain/academic/academic.rules.ts';
import { normalizeCourseText } from '../../domain/course-catalog/catalog.rules.ts';
import { profileSemester } from '@/features/academic-planner/academic-grade-presentation';
import './styles/academic-profile.css';
interface ProfileResponse {
  profile: Record<string, unknown> | null;
  selection: ProfileSelection;
  revision: string;
  needsReconciliation: boolean;
}
function MajorSelect({
  majors,
  value,
  onChange,
}: {
  majors: AcademicOptions['majors'];
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState('');
  const id = useId();
  const items = majors.filter((m) =>
    normalizeCourseText(m.name).includes(normalizeCourseText(query)),
  );
  return (
    <div className="academic-field">
      <span id={id}>Ngành học</span>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className="academic-combobox"
            role="combobox"
            aria-labelledby={id}
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-haspopup="listbox"
            aria-required="true"
          >
            {majors.find((m) => m.id === value)?.name ?? 'Chọn ngành học'}
            <ChevronDown size={16} />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="academic-major-menu"
            sideOffset={5}
            align="start"
          >
            <input
              type="search"
              aria-label="Tìm ngành học"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  document
                    .getElementById(`${id}-list`)
                    ?.querySelector<HTMLButtonElement>('[role="option"]')
                    ?.focus();
                }
              }}
            />
            <div
              id={`${id}-list`}
              role="listbox"
              aria-label="Các ngành học"
              onKeyDown={(e) => {
                if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key))
                  return;
                e.preventDefault();
                const buttons = Array.from(
                  e.currentTarget.querySelectorAll<HTMLButtonElement>(
                    '[role="option"]',
                  ),
                );
                const index = buttons.indexOf(
                  document.activeElement as HTMLButtonElement,
                );
                buttons[
                  e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? buttons.length - 1
                      : (index +
                          (e.key === 'ArrowDown' ? 1 : -1) +
                          buttons.length) %
                        buttons.length
                ]?.focus();
              }}
            >
              {items.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="option"
                  aria-selected={m.id === value}
                  onClick={() => {
                    onChange(m.id);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  {m.name}
                </button>
              ))}
              {!items.length && <p>Không tìm thấy ngành phù hợp.</p>}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

export function AcademicProfilePanel({
  recordCodes,
  onProfileChange,
  children,
}: {
  recordCodes: string[];
  onProfileChange: () => void;
  children?: (currentSemester: number | null) => ReactNode;
}) {
  const { notify, reload } = useApp();
  const [data, setData] = useState<{
    options: AcademicOptions;
    profile: ProfileResponse;
  } | null>(null);
  const [draft, setDraft] = useState<ProfileSelection | null>(null);
  const [editing, setEditing] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([
      api<AcademicOptions>('/academic/options'),
      api<ProfileResponse>('/academic/profile'),
    ])
      .then(([options, profile]) => {
        if (!active) return;
        setData({ options, profile });
        setDraft(profile.selection);
        setEditing(!profile.profile);
        setError('');
      })
      .catch((issue: unknown) => {
        if (active)
          setError(
            issue instanceof Error ? issue.message : 'Không thể tải hồ sơ.',
          );
      });
    return () => {
      active = false;
    };
  }, [retry]);
  if (!data || !draft)
    return (
      <section className="panel live-panel">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button
              className="button secondary"
              onClick={() => setRetry((v) => v + 1)}
            >
              Thử tải lại hồ sơ
            </button>
          </>
        ) : (
          <p role="status">Đang tải hồ sơ và chương trình…</p>
        )}
      </section>
    );
  const { options, profile } = data;
  const specializations = options.specializations.filter(
    (s) =>
      s.majorId === draft.majorId &&
      s.admissionYears.includes(draft.admissionYear),
  );
  const candidates = matchingPrograms(options, draft);
  const selected =
    candidates.find((p) => p.id === draft.programId) ??
    (candidates.length === 1 ? candidates[0] : null);
  const timeline = semesterOptions(draft.admissionYear, options.today);
  const years = [
    ...new Set([
      ...options.admissionYears,
      ...(profile.profile && Number(profile.profile.admissionYear) < 2021
        ? [Number(profile.profile.admissionYear)]
        : []),
    ]),
  ].sort((a, b) => a - b);
  const saved = profile.selection;
  const savedMajor = options.majors.find((m) => m.id === saved.majorId)?.name;
  const savedSpecialization = options.specializations.find(
    (s) => s.id === saved.specializationId,
  )?.name;
  const summary = profile.profile
    ? `${saved.universityId === 'uit' ? 'UIT' : 'Trường cần đối chiếu'} · ${savedMajor ?? String(profile.profile.major ?? 'Ngành cần đối chiếu')} · ${savedSpecialization ? savedSpecialization + ' · ' : ''}Khóa ${saved.admissionYear}`
    : 'Thiết lập hồ sơ học tập tùy chọn';
  function revise(values: Partial<ProfileSelection>) {
    const next = { ...draft!, ...values, programId: '' };
    if (
      !options.specializations.some(
        (s) =>
          s.id === next.specializationId &&
          s.majorId === next.majorId &&
          s.admissionYears.includes(next.admissionYear),
      )
    )
      next.specializationId = '';
    if (
      !semesterOptions(next.admissionYear, options.today).options.some(
        (o) => o.id === next.currentSemesterId && o.eligible,
      )
    )
      next.currentSemesterId = '';
    setDraft(next);
  }
  async function save() {
    if (!draft || pending) return;
    const changing =
      profile.profile &&
      JSON.stringify({ ...saved, currentSemesterId: '' }) !==
        JSON.stringify({
          ...draft,
          programId: selected?.id ?? '',
          currentSemesterId: '',
        });
    const needsConfirm = !!changing && recordCodes.length > 0;
    if (
      needsConfirm &&
      !window.confirm(
        `Đổi hồ sơ có thể thay đổi chương trình đang xem. ${recordCodes.length} kết quả đã nhập sẽ được giữ nguyên; chưa xác minh khả năng công nhận trong chương trình mới. Tiếp tục?`,
      )
    )
      return;
    setPending(true);
    setError('');
    let profilePersisted = false;
    try {
      const next = await api<ProfileResponse>('/academic/profile', 'PUT', {
        ...draft,
        programId: selected?.id ?? draft.programId,
        revision: profile.revision,
        confirmCurriculumChange: needsConfirm,
      });
      profilePersisted = true;
      setData({ options, profile: next });
      setDraft(next.selection);
      setEditing(false);
      onProfileChange();
      await reload();
      notify(
        'Đã lưu hồ sơ. Danh sách chương trình đã được cập nhật; kết quả học tập giữ nguyên.',
      );
    } catch (issue) {
      setError(
        profilePersisted
          ? 'Hồ sơ đã lưu nhưng chưa tải lại được chương trình. Bấm tải lại hồ sơ đã lưu để đối chiếu.'
          : issue instanceof Error
            ? issue.message
            : 'Không thể lưu hồ sơ.',
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <details className="panel live-panel academic-profile-section">
        <summary>Hồ sơ và học kỳ hiện tại (tùy chọn)</summary>
        <div className="panel-heading academic-profile-banner">
          <div>
            <h2>Hồ sơ học tập</h2>
            <p className="muted">{summary}</p>
          </div>
          {!editing && (
            <button
              className="button secondary"
              onClick={() => setEditing(true)}
            >
              Chỉnh sửa hồ sơ
            </button>
          )}
        </div>
        {profile.needsReconciliation && (
          <div className="info-callout">
            <p>
              Hồ sơ cũ được giữ nguyên. Vui lòng đối chiếu các lựa chọn trước
              khi lưu theo cấu trúc mới; chương trình cũ không được tự gán sang
              khóa khác.
            </p>
            <details>
              <summary>Xem dữ liệu hồ sơ cũ</summary>
              <dl className="legacy-profile-values">
                {(
                  [
                    ['university', 'Trường đã lưu'],
                    ['major', 'Ngành học đã lưu'],
                    ['admissionYear', 'Năm nhập học đã lưu'],
                    ['curriculumVersion', 'Phiên bản chương trình đã lưu'],
                    ['currentSemester', 'Học kỳ đã lưu'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{String(profile.profile?.[key] ?? 'Chưa nhập')}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </div>
        )}
        {error && (
          <div role="alert" className="form-error">
            <p>{error}</p>
            <button
              className="button secondary"
              onClick={() => setRetry((v) => v + 1)}
            >
              Tải lại hồ sơ đã lưu
            </button>
          </div>
        )}
        {editing && (
          <ValidatedForm
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <fieldset className="academic-profile-fields" disabled={pending}>
              <label>
                Trường
                <select
                  required
                  value={draft.universityId}
                  onChange={(e) => revise({ universityId: e.target.value })}
                >
                  {!draft.universityId && (
                    <option value="" disabled>
                      Giá trị cũ cần đối chiếu
                    </option>
                  )}
                  <option value="uit">{options.university.name}</option>
                </select>
              </label>
              <MajorSelect
                majors={options.majors}
                value={draft.majorId}
                onChange={(majorId) => revise({ majorId })}
              />
              <label>
                Năm nhập học
                <select
                  value={draft.admissionYear}
                  onChange={(e) =>
                    revise({ admissionYear: Number(e.target.value) })
                  }
                >
                  {!years.includes(draft.admissionYear) && (
                    <option disabled value={draft.admissionYear}>
                      {draft.admissionYear} (cần đối chiếu)
                    </option>
                  )}
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                      {y < 2021 ? ' (đã lưu)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Hệ đào tạo
                <select
                  required
                  value={draft.trainingModeId}
                  onChange={(e) => revise({ trainingModeId: e.target.value })}
                >
                  {!draft.trainingModeId && (
                    <option value="" disabled>
                      Chọn hệ đào tạo
                    </option>
                  )}
                  <option value="regular">Chính quy</option>
                </select>
              </label>
              {!!specializations.length && (
                <label>
                  Chuyên ngành
                  <select
                    value={draft.specializationId}
                    onChange={(e) =>
                      revise({ specializationId: e.target.value })
                    }
                  >
                    <option value="">Chưa chọn chuyên ngành</option>
                    {specializations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Học kỳ hiện tại
                <select
                  value={draft.currentSemesterId}
                  onChange={(e) =>
                    setDraft({ ...draft, currentSemesterId: e.target.value })
                  }
                >
                  <option value="">Chưa chọn học kỳ</option>
                  {timeline.options.map((o) => (
                    <option value={o.id} key={o.id} disabled={!o.eligible}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
            <p className="field-help">{timeline.note}</p>
            {draft.majorId &&
              !options.majors
                .find((m) => m.id === draft.majorId)
                ?.verifiedCohorts.includes(draft.admissionYear) && (
                <p className="field-help">
                  Chưa đối chiếu được danh sách chương trình chính quy của ngành
                  cho khóa này. Hồ sơ là lựa chọn do bạn cung cấp, không phải
                  xác nhận tuyển sinh.
                </p>
              )}
            {candidates.length > 1 ? (
              <label>
                Chương trình áp dụng
                <select
                  required
                  value={draft.programId}
                  onChange={(e) =>
                    setDraft({ ...draft, programId: e.target.value })
                  }
                >
                  <option value="">Chọn phiên bản chương trình</option>
                  {candidates.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="info-callout">
                {selected
                  ? `Chương trình áp dụng: ${selected.label}`
                  : 'Chưa có dữ liệu chương trình đào tạo cho lựa chọn này.'}
              </p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="button secondary"
                disabled={pending}
                onClick={() => {
                  setDraft(saved);
                  setEditing(false);
                }}
              >
                Hủy chỉnh sửa
              </button>
              <button
                className="button primary"
                disabled={pending || !draft.majorId || !draft.universityId}
              >
                Lưu hồ sơ học tập
              </button>
            </div>
            {!!profile.profile && (
              <div className="profile-danger-zone">
                <h3>Thao tác với hồ sơ</h3>
                <p>
                  Chỉ xóa hồ sơ tham chiếu; các lần học và kết quả vẫn được giữ.
                </p>
                <button
                  type="button"
                  className="button danger-text"
                  disabled={pending}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        'Xóa hồ sơ học tập? Kết quả học tập vẫn được giữ.',
                      )
                    )
                      return;
                    setPending(true);
                    setError('');
                    try {
                      await api('/academic/profile', 'DELETE');
                      const next =
                        await api<ProfileResponse>('/academic/profile');
                      setData({ options, profile: next });
                      setDraft(next.selection);
                      setEditing(true);
                      onProfileChange();
                      await reload();
                    } catch (issue) {
                      setError(
                        issue instanceof Error
                          ? issue.message
                          : 'Không thể xóa hồ sơ.',
                      );
                    } finally {
                      setPending(false);
                    }
                  }}
                >
                  Xóa hồ sơ học tập
                </button>
              </div>
            )}
          </ValidatedForm>
        )}
      </details>
      {children?.(profileSemester(saved.currentSemesterId))}
    </>
  );
}
