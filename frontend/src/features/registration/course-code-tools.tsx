'use client';
import { useRef, useState } from 'react';
import type { PlannerImport, PlannerPreview } from '@/domain/registration-plans/registration-planner';
import {
  exportCodes,
  matchCodes,
  registrationScript,
} from './course-code-tools.model';
import { selectionValidation } from '@/domain/timetable/section-groups';
import { api } from '@/lib/api';
import { localImportPreview } from '@/domain/timetable/uit-import';
import { Modal } from '../../components/ui';
import { useApp } from '../../shell/app-shell/app-provider';
import './styles/course-code-tools.css';

export function CourseCodeTools({
  imported,
  codes,
  onApply,
  onClose,
}: {
  imported: PlannerImport;
  codes: string[];
  onApply: (codes: string[]) => void;
  onClose: () => void;
}) {
  const { notify } = useApp();
  const [tab, setTab] = useState<'codes' | 'script'>('codes');
  const [input, setInput] = useState(''),
    [error, setError] = useState(''),
    [checking, setChecking] = useState(false);
  const [review, setReview] = useState<
    | (ReturnType<typeof matchCodes> & {
        usable: string[];
        preview: PlannerPreview | null;
      })
    | null
  >(null);
  const version = useRef(0),
    tabs = useRef<HTMLDivElement>(null);
  const normalized = exportCodes(codes),
    count = normalized ? normalized.split(',').length : 0;
  async function copy(value: string, description: string) {
    setError('');
    try {
      await navigator.clipboard.writeText(value);
      notify(description);
    } catch {
      setError(
        'Không sao chép tự động được. Hãy chọn văn bản trong ô và sao chép thủ công.',
      );
    }
  }
  async function inspect() {
    const token = ++version.current;
    setChecking(true);
    setError('');
    setReview(null);
    try {
      const matched = matchCodes(input, imported.sections);
      const usable = matched.matched.filter(
        (c) => !matched.unavailable.includes(c),
      );
      if (usable.length > 30)
        throw new Error(
          'Mỗi phương án tối đa 30 lớp. Vui lòng rút gọn danh sách.',
        );
      const preview = usable.length
        ? imported.localSource
          ? localImportPreview(imported, usable)
          : await api<PlannerPreview>(
              `/timetable-imports/${imported.id}/preview`,
              'POST',
              { codes: usable },
            )
        : null;
      if (version.current === token) setReview({ ...matched, usable, preview });
    } catch (issue) {
      if (version.current === token)
        setError(
          issue instanceof Error
            ? issue.message
            : 'Không đối chiếu được danh sách.',
        );
    } finally {
      if (version.current === token) setChecking(false);
    }
  }
  const validation = review
    ? selectionValidation(imported.sections, review.usable)
    : null;
  return (
    <Modal
      open
      title="Mã lớp & Script ĐKHP"
      description="Dùng các lớp đang chọn trong bản nháp hoặc phương án đã mở; không tự lưu hay xác nhận đăng ký."
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <div className="code-tools form-stack">
        <div
          role="tablist"
          aria-label="Công cụ mã lớp"
          className="code-tools-tabs"
          ref={tabs}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
              return;
            event.preventDefault();
            const next =
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? 1
                  : tab === 'codes'
                    ? 1
                    : 0;
            setTab(next ? 'script' : 'codes');
            tabs.current?.querySelectorAll('button')[next]?.focus();
          }}
        >
          <button
            id="codes-tab"
            role="tab"
            aria-selected={tab === 'codes'}
            aria-controls="codes-panel"
            tabIndex={tab === 'codes' ? 0 : -1}
            onClick={() => setTab('codes')}
          >
            Mã lớp
          </button>
          <button
            id="script-tab"
            role="tab"
            aria-selected={tab === 'script'}
            aria-controls="script-panel"
            tabIndex={tab === 'script' ? 0 : -1}
            onClick={() => setTab('script')}
          >
            Script ĐKHP
          </button>
        </div>
        <p>
          Đang chọn {count} lớp · {imported.fileName}
        </p>
        {tab === 'codes' ? (
          <div
            role="tabpanel"
            id="codes-panel"
            aria-labelledby="codes-tab"
            className="form-stack"
          >
            <label>
              Mã lớp đang chọn
              <textarea
                readOnly
                rows={3}
                value={normalized}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <button
              className="button secondary"
              disabled={!count}
              onClick={() =>
                void copy(normalized, `Đã sao chép ${count} mã lớp.`)
              }
            >
              Sao chép mã lớp
            </button>
            <label>
              Nhập danh sách mã lớp
              <textarea
                rows={4}
                maxLength={20000}
                value={input}
                placeholder="IS207.R11,IS207.R11.1"
                onChange={(e) => {
                  ++version.current;
                  setInput(e.target.value);
                  setReview(null);
                  setChecking(false);
                  setError('');
                }}
              />
            </label>
            <p className="field-help">
              Ngăn cách bằng dấu phẩy hoặc xuống dòng. Đối chiếu chính xác, phân
              biệt chữ hoa/thường; không tự bổ sung LT/TH.
            </p>
            <button
              className="button primary"
              disabled={!input.trim() || checking}
              onClick={() => void inspect()}
            >
              {checking ? 'Đang đối chiếu…' : 'Áp dụng danh sách'}
            </button>
            {review && (
              <section
                className="code-review"
                aria-label="Xem trước danh sách mã lớp"
                aria-live="polite"
              >
                <h3>
                  Tìm thấy {review.usable.length} lớp có thể đưa vào bản nháp
                </h3>
                {!!review.unknown.length && (
                  <p className="form-error">
                    Không tìm thấy: {review.unknown.join(', ')}
                  </p>
                )}
                {!!review.unavailable.length && (
                  <p className="form-error">
                    Chưa đưa vào bản nháp vì lịch nguồn cần kiểm tra:{' '}
                    {review.unavailable.join(', ')}
                  </p>
                )}
                <ul>
                  {review.usable.map((code) => (
                    <li key={code}>
                      {code} ·{' '}
                      {imported.sections.find((s) => s.code === code)?.name}
                    </li>
                  ))}
                </ul>
                {validation?.issues.map((issue, i) => (
                  <p className="planner-link-warning" key={i}>
                    {issue.message}
                  </p>
                ))}
                {review.preview && (
                  <p>
                    {review.preview.conflicts.length
                      ? `Có ${review.preview.conflicts.length} xung đột trong toàn kỳ.`
                      : 'Không phát hiện trùng giờ ở các buổi đã có lịch.'}
                    {!review.preview.conflictCheckComplete
                      ? ' Có lớp chưa có giờ; chưa kiểm tra trùng đầy đủ.'
                      : ''}
                  </p>
                )}
                {!!validation?.issues.length && (
                  <p>
                    Vẫn có thể dùng làm bản nháp để chỉnh sửa; chưa được xác
                    nhận các nhóm sai hoặc thiếu thành phần.
                  </p>
                )}
                {!!codes.length && (
                  <p>
                    Thao tác tiếp theo sẽ thay toàn bộ lựa chọn hiện tại (
                    {codes.length} lớp). Bản nháp chưa được tự lưu.
                  </p>
                )}
                {(review.unknown.length > 0 ||
                  review.unavailable.length > 0) && (
                  <p>
                    Chỉ các lớp tìm thấy, có lịch nguồn dùng được bên trên sẽ
                    được áp dụng.
                  </p>
                )}
                <button
                  className="button primary"
                  disabled={!review.usable.length}
                  onClick={() => {
                    onApply(review.usable);
                    onClose();
                  }}
                >
                  {codes.length
                    ? `Thay lựa chọn hiện tại bằng ${review.usable.length} lớp`
                    : `Dùng ${review.usable.length} lớp cho bản nháp`}
                </button>
              </section>
            )}
          </div>
        ) : (
          <div
            role="tabpanel"
            id="script-panel"
            aria-labelledby="script-tab"
            className="form-stack"
          >
            <label>
              Script hỗ trợ chọn checkbox
              <textarea
                readOnly
                rows={12}
                value={registrationScript(codes)}
                spellCheck={false}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <button
              className="button primary"
              disabled={!count}
              onClick={() =>
                void copy(registrationScript(codes), 'Đã sao chép Script ĐKHP.')
              }
            >
              Sao chép Script ĐKHP
            </button>
            <p className="code-script-notice">
              Đây là công cụ do bạn tự kiểm soát: chỉ thử chọn checkbox của mã
              lớp trùng chính xác trong bảng. Script chưa được xác minh với UIT
              Portal hiện tại, không bảo đảm đăng ký thành công và không tự gửi
              đăng ký. Hãy kiểm tra kết quả trước khi thao tác tiếp, chỉ sử dụng
              khi phù hợp quy định của website trường. MyUIT không chạy script,
              truy cập website trường hoặc thực hiện yêu cầu mạng thay bạn.
            </p>
            <p className="field-help">
              Chạy thủ công chỉ khi bạn hiểu nội dung và website cho phép. Xem
              báo cáo trong console; dòng trùng mã, thiếu checkbox hoặc checkbox
              bị khóa cần kiểm tra thủ công.
            </p>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
