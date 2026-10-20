'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  LayoutDashboard,
  CalendarDays,
  NotebookPen,
  Target,
  GraduationCap,
  Settings,
  Menu,
  X,
  FlaskConical,
  BookOpen,
  LibraryBig,
  ChevronRight,
  LogOut,
  LogIn,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useApp } from './app-provider';
import { SidebarHint } from './sidebar-hint';
import { AppFooter } from './app-footer';
import { UitLogo } from './uit-logo';
import {
  setSidebarCollapsed,
  sidebarSnapshot,
  sidebarServerSnapshot,
  subscribeSidebar,
} from '@/lib/sidebar-preference';
const links = [
  { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/calendar', label: 'Lịch của tôi', icon: CalendarDays },
  {
    href: '/registration-plans',
    label: 'Đăng ký học phần',
    icon: NotebookPen,
  },
  { href: '/courses', label: 'Tra cứu môn học', icon: BookOpen },
  { href: '/study-resources', label: 'Tài liệu học tập', icon: LibraryBig },
  { href: '/academic', label: 'Kế hoạch học tập', icon: GraduationCap },
  { href: '/goals', label: 'Mục tiêu học tập', icon: Target },
  { href: '/settings', label: 'Cài đặt', icon: Settings },
];
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobile, setMobile] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    sidebarSnapshot,
    sidebarServerSnapshot,
  );
  const { displayName, mode, logout, busy, today } = useApp();
  if (pathname === '/login' || pathname === '/register') return <>{children}</>;
  const current = links.find((link) =>
    link.href === '/' ? pathname === '/' : pathname.startsWith(link.href),
  );
  const sidebar = (compact: boolean, desktop: boolean) => (
    <>
      <div className="sidebar-header">
        <Link
          href="/"
          className="brand"
          aria-label="MyUIT · Tổng quan"
          onClick={() => setMobile(false)}
        >
          <UitLogo />
          <span className="sidebar-label">
            My<span className="brand-accent">UIT</span>
          </span>
        </Link>
        {desktop && (
          <SidebarHint
            compact={compact}
            label={
              collapsed
                ? 'Mở rộng thanh điều hướng'
                : 'Thu gọn thanh điều hướng'
            }
          >
            <button
              className="icon-button sidebar-collapse"
              aria-label={
                collapsed
                  ? 'Mở rộng thanh điều hướng'
                  : 'Thu gọn thanh điều hướng'
              }
              aria-expanded={!collapsed}
              aria-controls="desktop-navigation"
              onClick={() => setSidebarCollapsed(!collapsed)}
            >
              {collapsed ? (
                <PanelLeftOpen size={20} />
              ) : (
                <PanelLeftClose size={20} />
              )}
            </button>
          </SidebarHint>
        )}
      </div>
      <div className="workspace-label">KHÔNG GIAN CÁ NHÂN</div>
      <nav
        id={desktop ? 'desktop-navigation' : undefined}
        aria-label="Điều hướng chính"
      >
        {links.map(({ href, label, icon: Icon }) => (
          <SidebarHint compact={compact} label={label} key={href}>
            <Link
              href={href}
              key={href}
              className={`nav-link ${current?.href === href ? 'active' : ''}`}
              aria-current={current?.href === href ? 'page' : undefined}
              aria-label={label}
              onClick={() => setMobile(false)}
            >
              <Icon size={19} />
              <span className="sidebar-label">{label}</span>
            </Link>
          </SidebarHint>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <SidebarHint compact={compact} label="Cài đặt hồ sơ">
          <Link
            href="/settings"
            className="profile"
            onClick={() => setMobile(false)}
            aria-label="Cài đặt hồ sơ"
          >
            <span className="avatar">
              {displayName
                .trim()
                .split(/\s+/)
                .map((s) => s[0])
                .slice(-2)
                .join('')
                .toUpperCase() || 'M'}
            </span>
            <div className="sidebar-label">
              <strong>{displayName || 'Tài khoản MyUIT'}</strong>
              <span>
                {mode === 'demo' ? 'Tài khoản trải nghiệm' : 'Hồ sơ & cài đặt'}
              </span>
            </div>
            <Settings size={17} />
          </Link>
        </SidebarHint>
        {mode === 'api' ? (
          <SidebarHint compact={compact} label="Đăng xuất">
            <button
              className="button secondary account-logout"
              aria-label="Đăng xuất"
              disabled={busy}
              onClick={() => logout()}
            >
              <LogOut size={16} />
              <span className="sidebar-label">Đăng xuất</span>
            </button>
          </SidebarHint>
        ) : (
          <SidebarHint compact={compact} label="Xem giao diện đăng nhập">
            <Link
              href="/login"
              className="text-link"
              aria-label="Xem giao diện đăng nhập"
            >
              <LogIn size={18} />
              <span className="sidebar-label">Xem giao diện đăng nhập</span>
            </Link>
          </SidebarHint>
        )}
        <span className="version">MyUIT · Phiên bản phát triển 1.0</span>
      </div>
    </>
  );
  return (
    <Dialog.Root open={mobile} onOpenChange={setMobile}>
      <div className="app-shell">
        <a href="#main" className="skip-link">
          Đến nội dung chính
        </a>
        <aside className="sidebar desktop-sidebar">
          {sidebar(collapsed, true)}
        </aside>
        <Dialog.Portal>
          <Dialog.Overlay className="navigation-overlay" />
          <Dialog.Content className="sidebar mobile-drawer">
            <Dialog.Title className="sr-only">Điều hướng MyUIT</Dialog.Title>
            <Dialog.Description className="sr-only">
              Chọn trang trong không gian cá nhân.
            </Dialog.Description>
            <Dialog.Close
              className="icon-button mobile-close"
              aria-label="Đóng điều hướng"
            >
              <X size={20} />
            </Dialog.Close>
            {sidebar(false, false)}
          </Dialog.Content>
        </Dialog.Portal>
        <div className="main-column">
          <header className="topbar">
            <div className="breadcrumb">
              <Dialog.Trigger asChild>
                <button
                  className="icon-button mobile-toggle"
                  aria-label="Mở điều hướng"
                >
                  <Menu size={21} />
                </button>
              </Dialog.Trigger>
              <span className="breadcrumb-root">Không gian cá nhân</span>
              <ChevronRight size={14} />
              <strong>{current?.label ?? 'Trang không tồn tại'}</strong>
            </div>
            <span className="demo-tag">
              <span className="status-dot" />
              {mode === 'demo' ? 'Bản trải nghiệm' : 'Tài khoản cá nhân'}
            </span>
          </header>
          {mode === 'demo' && (
            <div className="demo-banner">
              <FlaskConical size={16} />
              <span>
                Dữ liệu mẫu · Thay đổi chỉ được giữ trong phiên hiện tại và mất
                khi tải lại trang.
              </span>
            </div>
          )}
          <main id="main" tabIndex={-1} className="main-content">
            {children}
          </main>
          <AppFooter year={Number(today.slice(0, 4))} />
        </div>
      </div>
    </Dialog.Root>
  );
}
