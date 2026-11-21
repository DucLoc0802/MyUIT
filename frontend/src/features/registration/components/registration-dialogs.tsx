'use client';
import { ConfirmationManagementDialog } from '@/features/registration/confirmation-management-dialog';
import { PlanComparisonDialog } from '@/features/registration/plan-comparison-dialog';
import { RegistrationConfirmationDialog } from '@/features/registration/registration-confirmation-dialog';
import { Modal } from '@/components/ui';
import { UitImportDialog } from '@/features/registration/uit-import-dialog';
import type { RegistrationWorkspaceState } from '@/features/registration/hooks/useRegistrationWorkspace';
import { api } from '@/lib/api';
import { type SavedPlan } from '@/domain/registration-plans/registration-planner';
import { semesterConflictIds } from '@/domain/timetable/semester-timetable';
import { X } from 'lucide-react';
type Props = Pick<
  RegistrationWorkspaceState,
  | 'lifecycleTarget'
  | 'setLifecycleTarget'
  | 'planId'
  | 'setPlanId'
  | 'setDirty'
  | 'reload'
  | 'setPlans'
  | 'setError'
  | 'importOpen'
  | 'setImportOpen'
  | 'acceptImport'
  | 'comparisonOpen'
  | 'setComparisonOpen'
  | 'busy'
  | 'savedOpen'
  | 'setSavedOpen'
  | 'plans'
  | 'openPlan'
  | 'confirmPlan'
  | 'imported'
  | 'error'
  | 'setConfirmPlan'
  | 'catalog'
  | 'perform'
  | 'notify'
>;
export function RegistrationDialogs({
  lifecycleTarget,
  setLifecycleTarget,
  planId,
  setPlanId,
  setDirty,
  reload,
  setPlans,
  setError,
  importOpen,
  setImportOpen,
  acceptImport,
  comparisonOpen,
  setComparisonOpen,
  busy,
  savedOpen,
  setSavedOpen,
  plans,
  openPlan,
  confirmPlan,
  imported,
  error,
  setConfirmPlan,
  catalog,
  perform,
  notify,
}: Props) {
  return (
    <>
      {lifecycleTarget && (
        <ConfirmationManagementDialog
          key={`${lifecycleTarget.planId}:${lifecycleTarget.kind}:${lifecycleTarget.groupId ?? ''}`}
          target={lifecycleTarget}
          onClose={() => setLifecycleTarget(null)}
          onComplete={async (result) => {
            setLifecycleTarget(null);
            if (result.planDeleted && planId === lifecycleTarget.planId) {
              setPlanId(null);
              setDirty(true);
            }
            try {
              const [fresh] = await Promise.all([
                api<SavedPlan[]>('/registration-plans'),
                reload(),
              ]);
              setPlans(fresh);
            } catch {
              setError(
                'Đã cập nhật xác nhận. Vui lòng tải lại phương án và lịch để xem trạng thái mới.',
              );
            }
          }}
        />
      )}
      {importOpen && (
        <UitImportDialog
          onClose={() => setImportOpen(false)}
          onParsed={acceptImport}
        />
      )}
      {comparisonOpen && (
        <PlanComparisonDialog onClose={() => setComparisonOpen(false)} />
      )}
      <Modal
        pending={busy}
        open={savedOpen}
        onOpenChange={setSavedOpen}
        title="Phương án đã lưu"
        description="Lưu phương án chưa có nghĩa đã đăng ký học phần."
      >
        <div className="form-stack">
          {!plans.length && <p>Chưa có phương án đã lưu.</p>}
          {plans.map((p) => (
            <article className="planner-saved-row" key={p.id}>
              <div>
                <h3>{p.title}</h3>
                <p>
                  {p.sections.length} lớp ·{' '}
                  {p.source === 'imported'
                    ? `${p.registeredCodes?.length ?? 0} lớp tự xác nhận`
                    : p.confirmed
                      ? 'Đã tự xác nhận'
                      : 'Chưa xác nhận'}
                </p>
              </div>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => void openPlan(p)}
              >
                Mở phương án {p.title}
              </button>
              <button
                className="icon-button"
                aria-label={`Xóa phương án ${p.title}`}
                disabled={busy}
                onClick={() => {
                  setSavedOpen(false);
                  setLifecycleTarget({ planId: p.id, kind: 'delete' });
                }}
              >
                <X size={17} />
              </button>
            </article>
          ))}
        </div>
      </Modal>
      {confirmPlan?.source === 'imported' &&
        imported &&
        imported.id === confirmPlan.importId && (
          <RegistrationConfirmationDialog
            key={confirmPlan.id}
            plan={confirmPlan}
            catalog={imported.sections}
            busy={busy}
            error={error}
            onClose={() => setConfirmPlan(null)}
            hasConflicts={(selected) =>
              semesterConflictIds(
                catalog
                  .filter((o) => selected.includes(o.code))
                  .map((o) => ({
                    ...o,
                    title: o.code,
                    category: 'class' as const,
                  })),
              ).length > 0
            }
            onConfirm={(registered) =>
              void perform(async () => {
                await api(
                  `/registration-plans/${confirmPlan.id}/registered-sections`,
                  'POST',
                  { codes: registered, attested: true },
                );
                setPlans((current) =>
                  current.map((p) =>
                    p.id === confirmPlan.id
                      ? {
                          ...p,
                          registeredCodes: registered,
                          confirmed: registered.length === p.sections.length,
                          sections: p.sections.map((s) => ({
                            ...s,
                            registered: registered.includes(s.code!),
                          })),
                        }
                      : p,
                  ),
                );
                setConfirmPlan(null);
                notify(
                  'Đã ghi nhận lớp bạn tự xác nhận và cập nhật lịch cá nhân.',
                );
                try {
                  const [fresh] = await Promise.all([
                    api<SavedPlan[]>('/registration-plans'),
                    reload(),
                  ]);
                  setPlans(fresh);
                } catch {
                  setError(
                    'Đã ghi nhận. Vui lòng tải lại phương án và lịch cá nhân.',
                  );
                }
              })
            }
          />
        )}
      <Modal
        pending={busy}
        open={!!confirmPlan && confirmPlan.source !== 'imported'}
        onOpenChange={(open) => {
          if (!open) setConfirmPlan(null);
        }}
        title="Xác nhận lớp thực tế đã đăng ký"
        description="Chỉ thực hiện sau khi đăng ký trên hệ thống trường. Đây là xác nhận của bạn; MyUIT không xác minh với UIT."
      >
        {confirmPlan && (
          <div className="form-stack">
            <button
              className="button primary"
              disabled={
                busy ||
                (!confirmPlan.confirmed &&
                  confirmPlan.validation?.sectionValidation?.valid === false)
              }
              onClick={() =>
                void perform(async () => {
                  if (
                    confirmPlan.confirmed &&
                    confirmPlan.confirmationSummary?.confirmedGroups
                  ) {
                    setConfirmPlan(null);
                    setLifecycleTarget({
                      planId: confirmPlan.id,
                      kind: 'reset',
                    });
                    return;
                  }
                  await api(`/registration-plans/${confirmPlan.id}`, 'PATCH', {
                    confirmed: !confirmPlan.confirmed,
                  });
                  setPlans((current) =>
                    current.map((p) =>
                      p.id === confirmPlan.id
                        ? { ...p, confirmed: !p.confirmed }
                        : p,
                    ),
                  );
                  setConfirmPlan(null);
                  notify('Đã cập nhật xác nhận của bạn.');
                  try {
                    const [fresh] = await Promise.all([
                      api<SavedPlan[]>('/registration-plans'),
                      reload(),
                    ]);
                    setPlans(fresh);
                  } catch {
                    setError(
                      'Đã cập nhật. Vui lòng tải lại phương án và lịch.',
                    );
                  }
                })
              }
            >
              {confirmPlan.confirmed
                ? 'Bỏ xác nhận'
                : 'Tôi đã đăng ký chính thức'}
            </button>
            {confirmPlan.source !== 'imported' &&
              confirmPlan.validation?.sectionValidation?.issues.map(
                (issue, i) => (
                  <p className="planner-link-warning" key={i}>
                    {issue.message}
                  </p>
                ),
              )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
