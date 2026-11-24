'use client';
import {
  campusHref,
  navigation,
  requestedRoom,
} from '@/shell/navigation/routes';
import {
  getHomePresentation,
  setHomePresentation,
  subscribeHomePresentation,
} from '@/shell/navigation/home-presentation';
import { localWriteIsPending, updateIsSafe } from '@/lib/update-safety';
import { Modal } from '@/components/ui';
import { connectionUnavailable, useConnectivity } from '../pwa/connectivity';
import {
  setSidebarCollapsed,
  sidebarServerSnapshot,
  sidebarSnapshot,
  subscribeSidebar,
} from '@/shell/navigation/sidebar-preference';
import * as Dialog from '@radix-ui/react-dialog';
import {
  ChevronRight,
  FlaskConical,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UsersRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Suspense,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { UitLogo } from '../../components/ui/uit-logo';
import { CampusWorkspace } from '../../features/campus/campus-workspace';
import { campusIcons } from '../navigation/icons';
import { SidebarHint } from '../navigation/sidebar-hint';
import {
  LogoHat,
  SnowfallLayer,
  WinterChromeSnow,
} from '../theme/seasonal-art';
import { AuthorDialog } from '../navigation/author-dialog';
import { OverviewSearch } from '../navigation/overview-search';
import { AppFooter } from './app-footer';
import { useApp } from './app-provider';
import './overview-shell.css';

const links = navigation
  .filter((entry) => entry.href !== '/' && entry.href !== '/campus-services')
  .map((n) => ({ ...n, icon: campusIcons[n.icon] }));

function subscribeHomeShell(refresh: () => void) {
  const unsubscribe = subscribeHomePresentation(refresh);
  window.addEventListener('popstate', refresh);
  return () => {
    unsubscribe();
    window.removeEventListener('popstate', refresh);
  };
}

function homeShellSnapshot() {
  return requestedRoom(window.location.search) ? 'map' : getHomePresentation();
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { state } = useConnectivity();
  const homePresentation = useSyncExternalStore(
    subscribeHomeShell,
    homeShellSnapshot,
    () => null,
  );
  const campusRoute = pathname === '/' || pathname === '/campus-map';
  const wantsMap =
    pathname === '/campus-map' ||
    (pathname === '/' && homePresentation === 'map');
  const [presentation, setPresentation] = useState({
    pathname,
    map: false,
    parked: false,
  });
  const { map, parked } = presentation;
  if (presentation.pathname !== pathname) {
    setPresentation({
      pathname,
      map: map && wantsMap,
      parked: parked && !(state === 'online' && pathname === '/campus-map'),
    });
  } else if (connectionUnavailable(state) && !parked) {
    setPresentation({ ...presentation, parked: true });
  } else if (!wantsMap && map) {
    setPresentation({ ...presentation, map: false });
  } else if (wantsMap && state === 'online' && !parked && !map) {
    setPresentation({ ...presentation, map: true });
  }
  if (pathname === '/login' || pathname === '/register') return <>{children}</>;
  if (campusRoute && wantsMap && map)
    return (
      <Suspense fallback={<p role="status">Đang mở MyUIT…</p>}>
        <CampusWorkspace
          connectionLost={parked || connectionUnavailable(state)}
          onOfflineExit={(href) => {
            setPresentation((current) => ({
              ...current,
              map: false,
              parked: true,
            }));
            if (href && href !== '/dashboard') {
              window.location.replace(href);
            } else {
              const url = new URL(window.location.href);
              url.searchParams.delete('workspace');
              window.history.replaceState(null, '', url.pathname + url.search);
            }
          }}
        />
      </Suspense>
    );
  return (
    <OverviewShell
      allowMap={() =>
        setPresentation((current) => ({ ...current, parked: false }))
      }
      onInteraction={() => {
        if (state === 'checking' && wantsMap && !parked)
          setPresentation((current) => ({ ...current, parked: true }));
      }}
    >
      {children}
    </OverviewShell>
  );
}

function OverviewShell({
  children,
  allowMap,
  onInteraction,
}: {
  children: ReactNode;
  allowMap: () => void;
  onInteraction: () => void;
}) {
  const pathname = usePathname();
  const { state, checkAgain } = useConnectivity();
  const router = useRouter();
  const [overlay, setOverlay] = useState<
    'navigation' | 'authors' | 'authors-closed' | null
  >(null);
  const mobile = overlay === 'navigation';
  const authors = overlay === 'authors';
  const setMobile = (open: boolean) =>
    setOverlay((active) =>
      open ? 'navigation' : active === 'navigation' ? null : active,
    );
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const modeSwitch = useRef<HTMLButtonElement>(null);
  const authorTrigger = useRef<HTMLElement | null>(null);
  const [confirmMap, setConfirmMap] = useState(false);
  const [nextLocation, setNextLocation] = useState<string | null>(null);
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    sidebarSnapshot,
    sidebarServerSnapshot,
  );
  const { busy, mode, today } = useApp();
  const current = navigation.find(
    (link) =>
      ((pathname === '/' || pathname === '/campus-map') &&
        link.href === '/dashboard') ||
      pathname === link.href ||
      pathname.startsWith(link.href + '/'),
  );
  const currentLabel =
    pathname === '/authors'
      ? 'Giới thiệu tác giả'
      : (current?.label ?? 'Trang không tồn tại');
  function openMap(location: string | null, confirmed = false) {
    if (state !== 'online') {
      checkAgain();
      return;
    }
    if (busy || localWriteIsPending()) return;
    if (!confirmed && !updateIsSafe()) {
      setNextLocation(location);
      setConfirmMap(true);
      return;
    }
    setConfirmMap(false);
    allowMap();
    if (!location) setHomePresentation('map');
    router.push(location ?? '/');
  }
  const sidebar = (compact: boolean, desktop: boolean) => (
    <>
      <div className="sidebar-header">
        <Link
          href="/dashboard"
          className="brand"
          aria-label="MyUIT · Tổng quan học tập"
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
        <SidebarHint compact={compact} label="Giới thiệu tác giả">
          <button
            type="button"
            className="nav-link sidebar-authors"
            aria-label="Giới thiệu tác giả"
            aria-haspopup="dialog"
            onClick={(event) => {
              authorTrigger.current = desktop
                ? event.currentTarget
                : mobileToggle.current;
              setOverlay('authors');
            }}
          >
            <UsersRound size={19} aria-hidden="true" />
            <span className="sidebar-label">Giới thiệu tác giả</span>
          </button>
        </SidebarHint>
        <span className="version">MyUIT · Không gian học tập cá nhân</span>
      </div>
    </>
  );
  return (
    <Dialog.Root open={mobile} onOpenChange={setMobile}>
      <div
        className="app-shell"
        data-presentation="overview"
        data-connectivity={state}
        onPointerDownCapture={onInteraction}
        onKeyDownCapture={onInteraction}
        onInputCapture={onInteraction}
      >
        <a href="#main" className="skip-link">
          Đến nội dung chính
        </a>
        <aside className="sidebar desktop-sidebar">
          <WinterChromeSnow />
          {sidebar(collapsed, true)}
        </aside>
        <Dialog.Portal>
          {!authors && overlay !== 'authors-closed' && (
            <Dialog.Overlay className="navigation-overlay" />
          )}
          <Dialog.Content
            className="sidebar mobile-drawer"
            inert={authors || overlay === 'authors-closed'}
            onCloseAutoFocus={(event) => {
              if (authors || overlay === 'authors-closed')
                event.preventDefault();
            }}
          >
            <WinterChromeSnow />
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
            <WinterChromeSnow />
            <div className="breadcrumb">
              <Dialog.Trigger asChild>
                <button
                  ref={mobileToggle}
                  className="icon-button mobile-toggle"
                  aria-label="Mở điều hướng"
                >
                  <Menu size={21} />
                </button>
              </Dialog.Trigger>
              {current?.icon !== 'study' && (
                <>
                  <span className="breadcrumb-root">Không gian học tập</span>
                  <ChevronRight size={14} />
                </>
              )}
              <strong>{currentLabel}</strong>
            </div>
            <button
              type="button"
              ref={modeSwitch}
              className="overview-mode-switch button secondary"
              aria-label="Chuyển sang bản đồ 3D"
              aria-disabled={state !== 'online'}
              aria-describedby={
                state !== 'online' ? 'myuit-connectivity-status' : undefined
              }
              disabled={busy}
              onClick={() => openMap(null)}
            >
              <Map size={17} aria-hidden="true" />
              <span>Bản đồ 3D</span>
            </button>
            {(pathname === '/' || pathname === '/dashboard') && (
              <OverviewSearch
                launch={(href) => router.push(href)}
                focus={(room) => openMap(campusHref(room))}
              />
            )}
          </header>
          <div
            className="overview-connection"
            role="status"
            id="myuit-connectivity-status"
            data-state={state}
          >
            {state === 'offline' && (
              <>
                <strong>Ngoại tuyến</strong>
                <span>
                  Bạn vẫn có thể học tập. Bản đồ 3D cần kết nối Internet.
                </span>
              </>
            )}
            {state === 'degraded' && (
              <>
                <strong>Kết nối gián đoạn</strong>
                <span>
                  Chưa kết nối được MyUIT. Các tính năng học tập trên thiết bị
                  vẫn dùng được.
                </span>
              </>
            )}
            {state === 'checking' && (
              <span>Đang kiểm tra kết nối cho Bản đồ 3D…</span>
            )}
          </div>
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
        <AuthorDialog
          open={authors}
          onOpenChange={(open) =>
            setOverlay(open ? 'authors' : 'authors-closed')
          }
          trigger={authorTrigger}
          fallbackTrigger={modeSwitch}
        />
        <Modal
          open={confirmMap}
          onOpenChange={setConfirmMap}
          title="Giữ lại công việc của bạn"
          description="Trang này có thay đổi chưa lưu. Chuyển sang bản đồ sẽ bỏ bản nháp."
        >
          <div className="form-actions">
            <button
              className="button secondary"
              onClick={() => setConfirmMap(false)}
            >
              Tiếp tục chỉnh sửa
            </button>
            <button
              className="button primary"
              onClick={() => openMap(nextLocation, true)}
            >
              Chuyển sang bản đồ
            </button>
          </div>
        </Modal>
      </div>
    </Dialog.Root>
  );
}
