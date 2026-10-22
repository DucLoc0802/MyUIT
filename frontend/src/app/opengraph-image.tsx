import { ImageResponse } from 'next/og';

export const alt = 'MyUIT — Bộ công cụ học tập dành cho sinh viên UIT';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(135deg, #15386d 0%, #1646c8 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif',
          color: '#ffffff',
          padding: '60px',
        }}
      >
        <div style={{ fontSize: 76, fontWeight: 800, marginBottom: 20, display: 'flex' }}>
          My<span style={{ color: '#93c5fd' }}>UIT</span>
        </div>
        <div
          style={{
            fontSize: 32,
            fontWeight: 600,
            color: '#e0e7ff',
            textAlign: 'center',
            maxWidth: 900,
          }}
        >
          Bộ công cụ học tập độc lập dành cho sinh viên UIT
        </div>
        <div
          style={{
            fontSize: 22,
            color: '#bfdbfe',
            marginTop: 24,
            textAlign: 'center',
          }}
        >
          Đăng ký học phần · Thời khóa biểu · Kế hoạch học tập · Tra cứu môn học
        </div>
      </div>
    ),
    { ...size }
  );
}
