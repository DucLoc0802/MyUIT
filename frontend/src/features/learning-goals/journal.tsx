'use client';
import { useState } from 'react';
import { Check, BookOpen } from 'lucide-react';
import { type Goal, canEditDate, formatDate, ratingBand } from '@/domain/learning-goals/goals';
import { useApp } from '../../shell/app-shell/app-provider';
import { Modal } from '../../components/ui';
import { useUpdateBlocker } from '../../shell/pwa/use-update-blocker';
export function Journal({
  goal,
  date,
  onClose,
}: {
  goal: Goal;
  date: string;
  onClose: () => void;
}) {
  const { today, updateEntry, busy } = useApp();
  const entry = goal.entries.find((e) => e.date === date);
  const [note, setNote] = useState(entry?.note ?? '');
  const [rating, setRating] = useState<number | null>(entry?.rating ?? null);
  const [original] = useState(() => ({ note, rating }));
  useUpdateBlocker(
    busy || note !== original.note || rating !== original.rating,
  );
  const editable = canEditDate(goal, date, today);
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Hôm nay bạn đã học được gì?"
      description={`${goal.title} · ${formatDate(date, { year: 'numeric' })}`}
    >
      <div className="journal-checkin">
        <div>
          <strong>
            {entry?.checkedIn
              ? 'Bạn đã ghi nhận ngày học này'
              : 'Ghi nhận một ngày học'}
          </strong>
          <p className="muted">Điểm danh và ghi chú được lưu độc lập.</p>
        </div>
        <button
          className={`button ${entry?.checkedIn ? 'secondary' : 'success'}`}
          disabled={!editable || busy}
          onClick={() =>
            updateEntry(goal.id, date, { checkedIn: !entry?.checkedIn })
          }
        >
          <Check size={16} />
          {entry?.checkedIn ? 'Bỏ điểm danh' : 'Điểm danh'}
        </button>
      </div>
      <form
        className="form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const saved = await updateEntry(goal.id, date, {
            note: note.trim(),
            rating,
          });
          if (saved) onClose();
        }}
      >
        <label>
          <span>
            <BookOpen size={16} className="inline-icon" /> Ghi chú
          </span>
          <textarea
            rows={5}
            className="daily-notes"
            maxLength={10000}
            value={note}
            disabled={!editable || busy}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Hôm nay tôi đã học được mục A, hiểu được cái B"
          />
        </label>
        <fieldset disabled={!editable || busy}>
          <legend>
            Bạn cảm thấy buổi học thế nào?{' '}
            <span className="muted">(không bắt buộc)</span>
          </legend>
          <div
            className="rating-options"
            role="group"
            aria-label="Tự đánh giá từ 1 đến 10, chọn lại để bỏ đánh giá"
          >
            {Array.from({ length: 10 }, (_, i) => (
              <button
                type="button"
                key={i}
                aria-pressed={rating === i + 1}
                className={`rating-${ratingBand(i + 1)} ${rating === i + 1 ? 'selected' : ''}`}
                onClick={() => setRating(rating === i + 1 ? null : i + 1)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="rating-labels">
            <span>Cần cố gắng hơn</span>
            <span>Rất hài lòng</span>
          </div>
        </fieldset>
        <p className="field-help">
          Đây là cảm nhận cá nhân, không phải điểm đánh giá kiến thức. Chọn lại
          mức đang chọn để bỏ đánh giá.
        </p>
        {!editable && (
          <p className="info-callout">
            Ghi chú chỉ xem. Chỉ mục tiêu đang học và các ngày trong thời gian
            cho phép mới có thể chỉnh sửa.
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Đóng
          </button>
          <button
            type="submit"
            className="button primary"
            disabled={!editable || busy}
          >
            Lưu ghi chú
          </button>
        </div>
      </form>
    </Modal>
  );
}
