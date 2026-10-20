'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty-state" role="alert">
      <h1>Chưa thể mở nội dung</h1>
      <p>Đã có lỗi xảy ra. Bạn có thể thử tải lại phần này.</p>
      <button className="button primary" onClick={reset}>
        Thử lại
      </button>
    </div>
  );
}
