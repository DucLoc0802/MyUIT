'use client';
import { localWriteIsPending, updateIsSafe } from '@/lib/update-safety';
import {
  glassEnabled,
  subscribeGlass,
} from '@/shell/glass-workspace/glass-preference';
import { navigation } from '@/shell/navigation/routes';
import { useSearchParams } from 'next/navigation';
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useUpdateBlocker } from '../pwa/use-update-blocker';
import { expandedByDefault, moduleFor, type Entry } from './workspace.model';

export type WorkspaceExit = (
  kind: 'close' | 'minimize',
  done: () => void,
) => (() => void) | undefined;

export function useGlassWorkspaces() {
  const enabled = useSyncExternalStore(
    subscribeGlass,
    glassEnabled,
    () => true,
  );
  const query = useSearchParams();
  const active = enabled ? query.get('workspace') : null;
  const [entries, setEntries] = useState<Entry[]>([]);
  const [confirmation, setConfirmation] = useState<{
    message: string;
    proceed: () => void;
  } | null>(null);
  const visible = entries.find((e) => e.id === active);
  const launcher = useRef<HTMLElement | null>(null);
  const minimizedDirty = useRef(false);
  const exit = useRef<(() => void) | undefined>(undefined);
  const cancelExit = () => {
    exit.current?.();
    exit.current = undefined;
  };
  useEffect(
    () => () => {
      exit.current?.();
      exit.current = undefined;
    },
    [active],
  );
  const finishAfterExit = (
    kind: 'close' | 'minimize',
    proceed: () => void,
    animate?: WorkspaceExit,
  ) => {
    cancelExit();
    const cancel = animate?.(kind, () => {
      exit.current = undefined;
      proceed();
    });
    if (cancel) exit.current = cancel;
    else proceed();
  };
  const hasUnsavedChanges = () =>
    minimizedDirty.current || !updateIsSafe('glass-session');
  const returnFocus = () => {
    if (launcher.current?.isConnected) launcher.current.focus();
    else
      document.querySelector<HTMLButtonElement>('.campus-menu-button')?.focus();
  };
  const updateUrl = (id: string | null, replace = false) => {
    const url = new URL(location.href);
    if (id) url.searchParams.set('workspace', id);
    else url.searchParams.delete('workspace');
    if (url.href !== location.href)
      window.history[replace ? 'replaceState' : 'pushState'](
        null,
        '',
        url.pathname + url.search,
      );
  };
  useUpdateBlocker(entries.length > 0, 'glass-session');
  useLayoutEffect(() => {
    if (entries.length && active !== entries[0]?.id) {
      minimizedDirty.current ||= !updateIsSafe('glass-session');
    }
  }, [active, entries]);
  useEffect(() => {
    if (active === entries[0]?.id) minimizedDirty.current = false;
  }, [active, entries]);
  useEffect(() => {
    if (!entries.length) return;
    const guard = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [entries.length]);
  function launch(href: string) {
    const url = new URL(href, location.origin),
      entryModule = moduleFor(url.pathname);
    if (!entryModule) return false;
    cancelExit();
    launcher.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const old = entries.find((e) => e.id === entryModule.icon);
    const proceed = () => {
      minimizedDirty.current = false;
      setEntries((previous) => {
        const existing = previous.find((e) => e.id === entryModule.icon);
        if (existing)
          return [
            {
              ...existing,
              href: url.pathname,
              search: url.search ? url.search.slice(1) : existing.search,
              expanded:
                url.pathname !== entryModule.href || url.search
                  ? true
                  : existing.expanded,
            },
          ];
        return [
          {
            id: entryModule.icon,
            href: url.pathname,
            search: url.search.slice(1),
            expanded:
              expandedByDefault(entryModule.icon) ||
              url.pathname !== entryModule.href ||
              !!url.search,
          },
        ];
      });
      updateUrl(entryModule.icon);
    };
    if (!old && entries.length > 0 && hasUnsavedChanges())
      setConfirmation({
        message:
          'Công cụ hiện tại có thay đổi chưa lưu. Chuyển sang công cụ khác sẽ bỏ bản nháp này. Bạn có muốn tiếp tục?',
        proceed,
      });
    else proceed();
    return true;
  }
  const syncRequested = useEffectEvent(() => {
    // Native history and React's query snapshot can settle in separate renders.
    // Resolve the latest URL here so an old timer cannot reopen the closed tool.
    const id = new URLSearchParams(location.search).get('workspace');
    const requested = navigation.find((n) => n.icon === id && n.href !== '/');
    if (requested && entries[0]?.id !== id) launch(requested.href);
  });
  useEffect(() => {
    const requested = navigation.find(
      (n) => n.icon === active && n.href !== '/',
    );
    if (!requested || entries[0]?.id === requested.icon) return;
    const timer = setTimeout(() => syncRequested(), 0);
    return () => clearTimeout(timer);
  }, [active, entries]);
  const cancelConfirmation = () => {
    if (active && entries[0] && active !== entries[0].id)
      updateUrl(entries[0].id, true);
    setConfirmation(null);
  };
  const prepareMinimize = () => {
    minimizedDirty.current = hasUnsavedChanges();
    returnFocus();
  };
  return {
    enabled,
    active,
    entries,
    visible,
    hasUnsavedChanges,
    revealRetained: () => {
      if (entries[0]) updateUrl(entries[0].id, true);
    },
    confirmation,
    setConfirmation,
    cancelConfirmation,
    launch,
    prepareMinimize,
    minimize: (animate?: WorkspaceExit) => {
      prepareMinimize();
      finishAfterExit('minimize', () => updateUrl(null), animate);
    },
    toggleSize: () =>
      setEntries((previous) =>
        previous.map((e) =>
          e.id === active ? { ...e, expanded: !e.expanded } : e,
        ),
      ),
    update: (id: string, search: string) =>
      setEntries((previous) =>
        previous.map((e) => (e.id === id ? { ...e, search } : e)),
      ),
    close: (animate?: WorkspaceExit) => {
      if (localWriteIsPending()) return;
      const proceed = () => {
        if (localWriteIsPending()) return;
        finishAfterExit(
          'close',
          () => {
            setEntries([]);
            minimizedDirty.current = false;
            updateUrl(null);
            returnFocus();
          },
          animate,
        );
      };
      if (hasUnsavedChanges())
        setConfirmation({
          message:
            'Công cụ này có thay đổi chưa lưu. Đóng sẽ bỏ bản nháp; dữ liệu đã lưu được giữ nguyên.',
          proceed,
        });
      else proceed();
    },
    leave: (proceed: () => void) => {
      if (hasUnsavedChanges())
        setConfirmation({
          message:
            'Công cụ này có thay đổi chưa lưu. Rời bản đồ sẽ bỏ bản nháp; dữ liệu đã lưu được giữ nguyên.',
          proceed,
        });
      else proceed();
    },
  };
}
export type GlassWorkspaceController = ReturnType<typeof useGlassWorkspaces>;
