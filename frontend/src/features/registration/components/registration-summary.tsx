'use client';
import type { RegistrationWorkspaceState } from '@/features/registration/hooks/useRegistrationWorkspace';
import { CircleCheck, GraduationCap, Layers, Save } from 'lucide-react';
type Props = Pick<
  RegistrationWorkspaceState,
  | 'codes'
  | 'sourceCredits'
  | 'credit'
  | 'saved'
  | 'dirty'
  | 'planId'
  | 'confirmed'
  | 'confirmedCount'
>;
export function RegistrationSummary({
  codes,
  sourceCredits,
  credit,
  saved,
  dirty,
  planId,
  confirmed,
  confirmedCount,
}: Props) {
  return (
    <>
      <dl
        className="planner-summary"
        aria-label="Tóm tắt phương án"
        aria-live="polite"
      >
        <div className="planner-stat" data-tone="selected">
          <dt>
            <Layers size={16} aria-hidden="true" />
            Lớp đã chọn
          </dt>
          <dd>Đã chọn {codes.length} lớp</dd>
          <small>Trong phương án hiện tại</small>
        </div>
        <div
          className="planner-stat planner-credit-stat"
          data-tone={sourceCredits.unknownClasses ? 'warning' : 'credits'}
        >
          <dt>
            <GraduationCap size={16} aria-hidden="true" />
            Tổng tín chỉ đã chọn
          </dt>
          <dd>
            {sourceCredits.unknownClasses === codes.length && codes.length > 0
              ? 'Chưa rõ tín chỉ'
              : `${sourceCredits.total.toLocaleString('vi', { maximumFractionDigits: 10 })} tín chỉ ${sourceCredits.unknownClasses ? 'đã biết' : credit.unknown ? 'theo lớp' : 'dự kiến'}`}
          </dd>
          <small>
            {sourceCredits.unknownClasses
              ? `${sourceCredits.unknownClasses} lớp chưa rõ SOTC · chưa đủ tổng`
              : credit.unknown
                ? 'Cộng SOTC từng lớp · chưa xác minh tổng môn LT/TH'
                : 'Theo SOTC trong tệp nguồn'}
          </small>
        </div>
        <div className="planner-stat" data-tone={saved ? 'saved' : 'warning'}>
          <dt>
            <Save size={16} aria-hidden="true" />
            Trạng thái phương án
          </dt>
          <dd>
            <span className="planner-state-chip">
              {dirty
                ? 'Chưa lưu phương án'
                : planId
                  ? 'Đã lưu phương án'
                  : 'Bản nháp mới'}
            </span>
          </dd>
          <small>
            {saved ? 'Các thay đổi đã được lưu' : 'Lưu để giữ phương án này'}
          </small>
        </div>
        <div
          className="planner-stat"
          data-tone={confirmed ? 'confirmed' : 'warning'}
        >
          <dt>
            <CircleCheck size={16} aria-hidden="true" />
            Trạng thái xác nhận
          </dt>
          <dd>
            <span className="planner-state-chip">
              {confirmedCount
                ? `Đã tự xác nhận ${confirmedCount} lớp`
                : confirmed
                  ? 'Đã tự xác nhận'
                  : 'Chưa xác nhận đăng ký'}
            </span>
          </dd>
          <small>Tự ghi nhận trong MyUIT</small>
        </div>
      </dl>
    </>
  );
}
