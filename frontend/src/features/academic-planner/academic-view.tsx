'use client';
import Link from 'next/link';
import {
  GraduationCap,
  FileText,
  ShieldCheck,
  ArrowRight,
  CircleHelp,
  ChartNoAxesCombined,
} from 'lucide-react';
import { useApp } from '../../shell/app-shell/app-provider';
import { PageHeading } from '../../components/ui';
import { AcademicWorkspace } from './academic-workspace';
export function AcademicView() {
  const { academicProfile, mode } = useApp();
  if (mode === 'api') return <AcademicWorkspace />;
  return (
    <>
      <PageHeading
        eyebrow="HIỂU RÕ HÀNH TRÌNH HỌC"
        title="Kế hoạch học tập"
        description="Góc nhìn minh bạch từ dữ liệu học tập thực tế của bạn."
      />
      <section className="academic-hero panel">
        <span className="academic-hero-icon">
          <GraduationCap size={42} strokeWidth={1.3} />
        </span>
        <span className="badge">Đang chờ dữ liệu được xác minh</span>
        <h2>
          Mỗi hành trình học
          <br />
          cần một góc nhìn rõ ràng.
        </h2>
        <p>
          GPA, tín chỉ và các học phần còn lại sẽ được phân tích khi có bảng
          điểm cùng chương trình đào tạo đã xác minh.
        </p>
        <Link href="/settings" className="button primary">
          {academicProfile
            ? 'Xem hồ sơ học tập mẫu'
            : 'Thiết lập hồ sơ tùy chọn'}
          <ArrowRight size={17} />
        </Link>
        <small>
          Bạn vẫn có thể sử dụng đầy đủ giao diện Lịch và Mục tiêu mà không cần
          hồ sơ học tạp.
        </small>
      </section>
      <div className="academic-requirements">
        <article className="panel">
          <FileText size={22} />
          <h3>Bảng điểm của bạn</h3>
          <p>
            Cần dữ liệu học phần, điểm và tín chỉ thực tế. Chưa có dữ liệu bảng
            điểm trong phiên mẫu.
          </p>
        </article>
        <article className="panel">
          <ShieldCheck size={22} />
          <h3>Chương trình đã xác minh</h3>
          <p>
            Cần chương trình đúng ngành, khóa và phiên bản. Chưa được cung cấp
            tài liệu chính thức.
          </p>
        </article>
        <article className="panel">
          <ChartNoAxesCombined size={22} />
          <h3>Quy tắc tính minh bạch</h3>
          <p>
            Quy định GPA, học lại và tín chỉ cần nguồn xác thực trước khi triển
            khai phép tính.
          </p>
        </article>
      </div>
      <section className="panel analysis-placeholder">
        <div>
          <h2>Phân tích tình hình học tập</h2>
          <p className="muted">
            Hướng phân tích dự kiến: cải thiện GPA, học phần còn lại và chuẩn bị
            học kỳ.
          </p>
        </div>
        <button
          className="button secondary"
          disabled
          aria-describedby="analysis-reason"
        >
          Phân tích tình hình học tập
        </button>
        <p id="analysis-reason" className="field-help">
          <CircleHelp size={14} />
          Bản trải nghiệm không chạy phân tích. Chế độ tài khoản có thể kiểm tra
          dữ liệu còn thiếu; phép tính cần quy định học tập đã xác minh.
        </p>
      </section>
    </>
  );
}
