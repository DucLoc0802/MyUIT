'use client';
import { setGlassEnabled } from '@/shell/glass-workspace/glass-preference';
import { dockRoutes, navigation } from '@/shell/navigation/routes';
import * as Dialog from '@radix-ui/react-dialog';
import { Menu, MoreHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import type { Dispatch, MouseEvent, RefObject, SetStateAction } from 'react';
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
  setDrawer: Dispatch<SetStateAction<boolean>>;
  hasOtherWorkspaces: boolean;
}

export function CampusHeader({ triggerRef }: TriggerProps) {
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
}: Pick<DockProps, 'glass' | 'launch' | 'setDrawer'> & TriggerProps) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="campus-drawer-overlay" />
      <Dialog.Content
        className="campus-drawer"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          triggerRef.current?.focus();
        }}
      >
        <div className="campus-drawer-heading">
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
          {[...new Set(navigation.map((n) => n.group))].map((group) => (
            <section key={group}>
              <h2>{group}</h2>
              {navigation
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
