'use client';
import Link from 'next/link';
export function AuthView({ register = false }: { register?: boolean }) {
  void register;
  return (
    <div className="empty-state">
      <h1>MyUIT</h1>
      <p>
        Dữ liệu được lưu trên trình duyệt của bạn. Không cần tài khoản để sử
        dụng MyUIT.
      </p>
      <Link href="/" className="button primary">
        Mở không gian học tập
      </Link>
    </div>
  );
}
