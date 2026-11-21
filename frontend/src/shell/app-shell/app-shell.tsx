'use client';
import { isCampusRoute, navigation } from '@/shell/navigation/routes';
import {
  setSidebarCollapsed,
  sidebarServerSnapshot,
  sidebarSnapshot,
  subscribeSidebar,
} from '@/shell/navigation/sidebar-preference';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ChevronRight,
  Facebook,
  FlaskConical,
  Github,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Suspense,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { UitLogo } from '../../components/ui/uit-logo';
import { CampusWorkspace } from '../../features/campus/campus-workspace';
import { campusIcons } from '../navigation/icons';
import { SidebarHint } from '../navigation/sidebar-hint';
import { LogoHat, SnowfallLayer } from '../theme/seasonal-art';
import { AppFooter } from './app-footer';
import { useApp } from './app-provider';

const links = navigation.map((n) => ({ ...n, icon: campusIcons[n.icon] }));
const socialLinks = [
  {
    label: 'Lộc',
    platform: 'Facebook',
    href: 'https://www.facebook.com/DucLoc0802/',
    icon: Facebook,
  },
  {
    label: 'Duck Lock',
    platform: 'GitHub',
    href: 'https://github.com/DucLoc0802',
    icon: Github,
  },
];
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobile, setMobile] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    sidebarSnapshot,
    sidebarServerSnapshot,
  );
  const { mode, today } = useApp();
  if (isCampusRoute(pathname))
    return (
      <Suspense fallback={<p role="status">Đang mở bản đồ UIT…</p>}>
        <CampusWorkspace />
      </Suspense>
    );
  if (pathname === '/login' || pathname === '/register') return <>{children}</>;
  const current = links.find((link) =>
    link.href === '/'
      ? isCampusRoute(pathname)
      : pathname.startsWith(link.href),
  );
  const sidebar = (compact: boolean, desktop: boolean) => (
    <>
      <div className="sidebar-header">
        <Link
          href="/"
          className="brand"
          aria-label="MyUIT · Bản đồ UIT"
          onClick={() => setMobile(false)}
        >
          <span className="winter-logo">
            <UitLogo />
            <LogoHat />
          </span>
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
      <div className="workspace-label">KHÔNG GIAN HỌC TẬP</div>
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
        <div
          className="sidebar-social-links"
          role="group"
          aria-label="Liên kết tác giả"
        >
          {socialLinks.map(({ label, platform, href, icon: Icon }) => (
            <SidebarHint
              compact={compact}
              label={`${platform} · ${label}`}
              key={platform}
            >
              <a
                className="sidebar-social-card"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${platform} · ${label} (mở trong thẻ mới)`}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="sidebar-label">{label}</span>
              </a>
            </SidebarHint>
          ))}
        </div>
        <span className="version">MyUIT · Không gian học tập cá nhân</span>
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
              Chọn trang trong không gian học tập.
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
          <SnowfallLayer />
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
              <span className="breadcrumb-root">Không gian học tập</span>
              <ChevronRight size={14} />
              <strong>{current?.label ?? 'Trang không tồn tại'}</strong>
            </div>
            <span className="demo-tag"></span>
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
