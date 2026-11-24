'use client';
import { setGlassEnabled } from '@/shell/glass-workspace/glass-preference';
import { dockRoutes, navigation } from '@/shell/navigation/routes';
import * as Dialog from '@radix-ui/react-dialog';
import {
  LayoutDashboard,
  Menu,
  MoreHorizontal,
  UsersRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import type { MouseEvent, RefObject } from 'react';
import { UitLogo } from '../../components/ui/uit-logo';
import { campusIcons } from '../../shell/navigation/icons';
import type { GlassWorkspaceController } from '../glass-workspace/use-glass-workspaces';
import { LogoHat, WinterChromeSnow } from '../theme/seasonal-art';
interface TriggerProps {
  triggerRef: RefObject<HTMLButtonElement | null>;
}
interface DockProps {
  glass: GlassWorkspaceController;
  launch: (event: MouseEvent<HTMLAnchorElement>, href: string) => void;
  setDrawer: (open: boolean) => void;
  hasOtherWorkspaces: boolean;
}

export function CampusHeader({
  triggerRef,
  onSwitch,
}: TriggerProps & {
  onSwitch: () => void;
}) {
  return (
    <header className="campus-header">
      <WinterChromeSnow />
      <Dialog.Trigger asChild>
        <button
          ref={triggerRef}
          type="button"
          aria-label="Mở điều hướng MyUIT"
          className="campus-menu-button"
        >
          <Menu size={22} />
        </button>
      </Dialog.Trigger>
      <Link href="/" className="campus-brand" aria-label="MyUIT · Bản đồ UIT">
        <span className="winter-logo">
          <UitLogo />
          <LogoHat />
        </span>
        <span>
          <strong>
            My<span>UIT</span>
          </strong>
          <small>Campus GIS</small>
        </span>
      </Link>
      <button
        type="button"
        className="campus-mode-switch"
        onClick={onSwitch}
        aria-label="Chuyển sang giao diện tổng quan"
      >
        <LayoutDashboard size={18} aria-hidden="true" />
        <span>Tổng quan</span>
      </button>
    </header>
  );
}
export function CampusDock({
  glass,
  launch,
  setDrawer,
  hasOtherWorkspaces,
}: DockProps) {
  return (
    <nav
      id="campus-navigation"
      className="campus-dock"
      aria-label="Truy cập nhanh MyUIT"
    >
      <WinterChromeSnow />
      {dockRoutes.map((href) => {
        const entry = navigation.find((n) => n.href === href)!;
        const Icon = campusIcons[entry.icon];
        return (
          <Link
            key={href}
            href={href}
            className={`campus-dock-item${(href === '/' && !glass.visible) || glass.visible?.id === entry.icon ? ' active' : ''}`}
            data-retained={glass.entries.some((e) => e.id === entry.icon)}
            aria-current={
              (href === '/' && !glass.visible) ||
              glass.visible?.id === entry.icon
                ? 'page'
                : undefined
            }
            onClick={(event) => launch(event, href)}
          >
            <Icon size={21} />
            <span>{'short' in entry ? entry.short : entry.label}</span>
          </Link>
        );
      })}
      <button
        className={`campus-dock-item${glass.visible && hasOtherWorkspaces && !dockRoutes.some((href) => navigation.find((n) => n.href === href)?.icon === glass.visible?.id) ? ' active' : ''}`}
        data-retained={hasOtherWorkspaces}
        onClick={() => setDrawer(true)}
        aria-label="Khác · Mở điều hướng MyUIT"
      >
        <MoreHorizontal size={21} />
        <span>Khác</span>
      </button>
    </nav>
  );
}
export function CampusDrawer({
  glass,
  launch,
  setDrawer,
  triggerRef,
  onAuthors,
  authorHandoff,
}: Pick<DockProps, 'glass' | 'launch' | 'setDrawer'> &
  TriggerProps & {
    onAuthors: () => void;
    authorHandoff: boolean;
  }) {
  const entries = navigation.filter(
    (n) => n.href !== '/campus-services' && n.href !== '/study',
  );
  return (
    <Dialog.Portal>
      {!authorHandoff && <Dialog.Overlay className="campus-drawer-overlay" />}
      <Dialog.Content
        className="campus-drawer"
        inert={authorHandoff}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (!authorHandoff) triggerRef.current?.focus();
        }}
      >
        <div className="campus-drawer-heading">
          <WinterChromeSnow />
          <Dialog.Title>Không gian MyUIT</Dialog.Title>
          <Dialog.Close aria-label="Đóng điều hướng MyUIT">
            <X size={22} />
          </Dialog.Close>
        </div>
        <Dialog.Description className="campus-drawer-description">
          Campus và công cụ học tập của bạn.
        </Dialog.Description>
        {!glass.enabled && glass.entries.length > 0 && (
          <button
            className="button secondary"
            onClick={() => {
              setGlassEnabled(true);
              setDrawer(false);
            }}
          >
            Khôi phục các cửa sổ đang giữ
          </button>
        )}
        <nav aria-label="Điều hướng MyUIT">
          {[...new Set(entries.map((n) => n.group))].map((group) => (
            <section key={group}>
              <h2>{group}</h2>
              {entries
                .filter((n) => n.group === group)
                .map((entry) => {
                  const Icon = campusIcons[entry.icon];
                  return (
                    <Link
                      key={entry.href}
                      href={entry.href}
                      aria-label={entry.label}
                      aria-description={
                        glass.entries.some((e) => e.id === entry.icon)
                          ? glass.visible?.id === entry.icon
                            ? 'Đang mở'
                            : 'Đã thu nhỏ'
                          : undefined
                      }
                      aria-current={
                        (entry.href === '/' && !glass.visible) ||
                        glass.visible?.id === entry.icon
                          ? 'page'
                          : undefined
                      }
                      onClick={(event) => {
                        setDrawer(false);
                        launch(event, entry.href);
                      }}
                    >
                      <Icon size={20} />
                      <span>
                        {entry.label}
                        {glass.entries.some((e) => e.id === entry.icon) && (
                          <small className="campus-module-state">
                            {glass.visible?.id === entry.icon
                              ? 'Đang mở'
                              : 'Đã thu nhỏ'}
                          </small>
                        )}
                      </span>
                    </Link>
                  );
                })}
              {group === 'Ứng dụng' && (
                <button
                  type="button"
                  className="campus-drawer-authors"
                  aria-haspopup="dialog"
                  onClick={onAuthors}
                >
                  <UsersRound size={20} aria-hidden="true" />
                  <span>Giới thiệu tác giả</span>
                </button>
              )}
            </section>
          ))}
        </nav>
        <p className="campus-drawer-credit">
          Bản đồ bởi UIT iMap · helitoo
          <br />
          Thông tin tác giả và giấy phép trong Về iMap.
        </p>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
