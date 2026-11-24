'use client';
import type { RegistrationWorkspaceState } from '@/features/registration/hooks/useRegistrationWorkspace';
type Props = Pick<
  RegistrationWorkspaceState,
  'activePlan' | 'busy' | 'dirty' | 'setLifecycleTarget'
>;
export function RegistrationStatus({
  activePlan,
  busy,
  dirty,
  setLifecycleTarget,
}: Props) {
  return (
    <>
      {activePlan && (
        <section
          className="planner-confirmation-manager"
          aria-label="Quản lý xác nhận"
        >
          <header>
            <h2>Quản lý xác nhận</h2>
            <button
              className="button secondary"
              disabled={
                busy ||
                dirty ||
                !activePlan.confirmationSummary?.confirmedGroups
              }
              onClick={() =>
                setLifecycleTarget({ planId: activePlan.id, kind: 'reset' })
              }
            >
              Reset toàn bộ xác nhận
            </button>
          </header>
          <p>
            {activePlan.confirmationSummary?.confirmedGroups ?? 0} nhóm đang tự
            xác nhận · chỉ quản lý dữ liệu MyUIT, không hủy đăng ký trên hệ
            thống trường.
          </p>
          {!activePlan.confirmationSummary?.confirmedGroups && (
            <p>Chưa có nhóm đã xác nhận để hủy/reset.</p>
          )}
          {activePlan.confirmationSummary?.groups
            .filter((g) => g.active)
            .map((group) => (
              <div className="planner-confirmation-group" key={group.id}>
                <div>
                  <strong>{group.parentClassCode}</strong>
                  <p>
                    {group.codes.join(', ')} · {group.calendarSeries} lịch liên
                    kết
                  </p>
                  {!!group.missingSeries && (
                    <p className="form-error">
                      Thiếu {group.missingSeries} buổi so với nguồn. Hủy xác
                      nhận và xác nhận lại nếu muốn bổ sung lịch; các buổi đã
                      hủy bằng ngoại lệ vẫn giữ trạng thái hủy.
                    </p>
                  )}
                </div>
                <button
                  className="button secondary"
                  aria-label={`Hủy xác nhận nhóm lớp ${group.parentClassCode}`}
                  disabled={busy || dirty}
                  onClick={() =>
                    setLifecycleTarget({
                      planId: activePlan.id,
                      kind: 'group',
                      groupId: group.id,
                    })
                  }
                >
                  Hủy xác nhận nhóm lớp
                </button>
              </div>
            ))}
        </section>
      )}
    </>
  );
}
