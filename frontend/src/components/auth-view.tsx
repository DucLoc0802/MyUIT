'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApp } from './app-provider';
import { ValidatedForm } from './ui';
import { ArrowRight, Eye, EyeOff, ArrowLeft, Check } from 'lucide-react';
import { UitLogo } from './uit-logo';
export function AuthView({ register = false }: { register?: boolean }) {
  const { mode, authenticate, busy, error } = useApp();
  const [show, setShow] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <Link href="/" className="brand">
          <UitLogo />
          <span>
            My<span className="brand-accent">UIT</span>
          </span>
        </Link>
        <div>
          <p className="eyebrow">KHÔNG GIAN HỌC TẬP CỦA BẠN</p>
          <h1>
            Học theo nhịp riêng.
            <br />
            Tiến xa mỗi ngày.
          </h1>
          <p>
            Một nơi cho thời gian biểu, những mục tiêu
            <br />
            và điều bạn học được trên hành trình.
          </p>
          <div className="auth-features">
            <span>
              <Check size={17} />
              Lịch trình rõ ràng
            </span>
            <span>
              <Check size={17} />
              Thói quen bền vững
            </span>
            <span>
              <Check size={17} />
              Góc nhìn minh bạch
            </span>
          </div>
        </div>
        <small>
          MyUIT là dự án cá nhân, không phải hệ thống chính thức của Trường Đại
          học Công nghệ Thông tin.
        </small>
      </section>
      <main className="auth-form-area">
        <Link href="/" className="back-link">
          <ArrowLeft size={16} />
          {mode === 'demo'
            ? 'Khám phá bản trải nghiệm'
            : 'Về không gian cá nhân'}
        </Link>
        <div className="auth-form">
          <span className="badge">
            {mode === 'demo'
              ? 'Giao diện mẫu · Chưa kết nối xác thực'
              : 'Tài khoản MyUIT'}
          </span>
          <h2>
            {register ? 'Bắt đầu hành trình của bạn' : 'Chào mừng bạn trở lại'}
          </h2>
          <p className="muted">
            {register
              ? 'Một bước nhỏ cho những điều bạn muốn học.'
              : 'Một ngày mới để tiếp tục những điều đang làm.'}
          </p>
          <ValidatedForm
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (mode === 'demo') {
                setSubmitted(true);
                return;
              }
              const data = new FormData(e.currentTarget);
              await authenticate(register ? 'register' : 'login', {
                email: String(data.get('email') ?? ''),
                password: String(data.get('password') ?? ''),
                ...(register
                  ? { displayName: String(data.get('name') ?? '') }
                  : {}),
              });
            }}
          >
            {register && (
              <label>
                Tên hiển thị
                <input
                  name="name"
                  required
                  maxLength={60}
                  pattern=".*\S.*"
                  autoComplete="name"
                  placeholder="Tên của bạn"
                />
              </label>
            )}
            <label>
              Email
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="ban@example.com"
              />
            </label>
            <label>
              Mật khẩu
              <div className="password-input">
                <input
                  name="password"
                  type={show ? 'text' : 'password'}
                  required
                  minLength={mode === 'demo' ? 8 : 12}
                  maxLength={128}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  placeholder={
                    mode === 'demo' ? 'Ít nhất 8 ký tự' : 'Ít nhất 12 ký tự'
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  aria-pressed={show}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {submitted && (
              <p className="info-callout" role="status">
                Biểu mẫu hợp lệ. Đây là giao diện mẫu; chưa tạo tài khoản hoặc
                phiên đăng nhập. Không có thông tin được gửi đi.
              </p>
            )}
            <button type="submit" className="button primary" disabled={busy}>
              {mode === 'demo'
                ? register
                  ? 'Thử biểu mẫu đăng ký'
                  : 'Thử biểu mẫu đăng nhập'
                : register
                  ? 'Đăng ký'
                  : 'Đăng nhập'}
              <ArrowRight size={17} />
            </button>
            <p className="field-help">
              {mode === 'demo'
                ? 'Vui lòng dùng thông tin giả để đánh giá giao diện.'
                : 'Mật khẩu cần từ 12 đến 128 ký tự.'}
            </p>
          </ValidatedForm>
          <p className="auth-switch">
            {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
            <Link href={register ? '/login' : '/register'}>
              {register ? 'Đăng nhập' : 'Đăng ký'}
            </Link>
          </p>
          <p className="auth-recovery">
            Khôi phục mật khẩu chưa khả dụng vì chưa cấu hình dịch vụ gửi email.
          </p>
        </div>
      </main>
    </div>
  );
}
