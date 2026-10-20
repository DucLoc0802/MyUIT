export default function Loading() {
  return (
    <div className="loading-state" role="status">
      <span className="loading-bar" />
      <span className="loading-bar short" />
      <span className="loading-block" />
      <p>Đang mở không gian của bạn…</p>
    </div>
  );
}
