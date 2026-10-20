import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="empty-state">
      <p className="eyebrow">404</p>
      <h1>Trang này chưa có ở đây</h1>
      <p>Quay lại không gian cá nhân để tiếp tục.</p>
      <Link className="button primary" href="/">
        Về tổng quan
      </Link>
    </div>
  );
}
