'use client';
import { useGlassWorkspaces } from '@/shell/glass-workspace/use-glass-workspaces';
import {
  CampusDock,
  CampusDrawer,
  CampusHeader,
} from '@/shell/navigation/campus-navigation';
import {
  dockRoutes,
  isCampusMessage,
  navigation,
  requestedRoom,
  type CampusMessage,
} from '@/shell/navigation/routes';
import * as Dialog from '@radix-ui/react-dialog';
import { LoaderCircle, Map, RotateCcw, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { GlassWorkspaces } from '../../shell/glass-workspace/glass-workspaces';
import '../../shell/glass-workspace/styles/glass-workspaces.css';
import { useAppearance } from '../../shell/theme/appearance-provider';
import { CampusHud } from './campus-hud';
import './styles/campus-workspace.css';

// One small session snapshot, no hidden renderer and no personal database reads.
let lastView: Extract<CampusMessage, { type: 'VIEW_CHANGED' }> | null = null;
const utilityPath = (path: string) =>
  /^\/(?:uit|imap|schedule|transport)$/.test(path);
const subscribeMobile = (callback: () => void) => {
  const media = window.matchMedia('(max-width: 767px)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};
export function CampusWorkspace() {
  const glass = useGlassWorkspaces();
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia('(max-width: 767px)').matches,
    () => true,
  );
  const [hudCollapsed, setHudCollapsed] = useState<boolean | null>(null);
  const [gisSelection, setGisSelection] = useState(false);
  const [gisUtilityOpen, setGisUtilityOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const iframe = useRef<HTMLIFrameElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const ready = useRef(false);
  const sent = useRef('');
  const router = useRouter();
  const query = useSearchParams();
  const room = requestedRoom(query.toString());
  const from = query.get('from')?.trim().slice(0, 120) || null;
  const desired = useRef(room);
  const desiredFrom = useRef(from);
  const activeRoute = useRef('');
  const theme = useAppearance();
  const currentTheme = useRef(theme);
  useEffect(() => {
    desired.current = room;
    desiredFrom.current = from;
    currentTheme.current = theme;
  });
  const post = (value: CampusMessage) =>
    iframe.current?.contentWindow?.postMessage(value, location.origin);
  const sendLocation = useCallback((code: string, start: string | null) => {
    setGisSelection(true);
    const requestId = crypto.randomUUID();
    activeRoute.current = start ? requestId : '';
    iframe.current?.contentWindow?.postMessage(
      start
        ? {
            version: 1,
            type: 'SHOW_ROUTE',
            requestId,
            fromRoom: start,
            toRoom: code,
          }
        : { version: 1, type: 'FOCUS_LOCATION', requestId, roomCode: code },
      location.origin,
    );
  }, []);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.origin !== location.origin ||
        event.source !== iframe.current?.contentWindow ||
        !isCampusMessage(event.data)
      )
        return;
      const value = event.data;
      if (value.type === 'GIS_READY') {
        const alreadyReady = ready.current;
        ready.current = true;
        setStatus('ready');
        setMessage('');
        post({ version: 1, type: 'SET_THEME', theme: currentTheme.current });
        if (desired.current) {
          sent.current = `${desiredFrom.current ?? ''}|${desired.current}`;
          sendLocation(desired.current, desiredFrom.current);
        } else if (lastView && !alreadyReady) {
          setGisUtilityOpen(utilityPath(lastView.path));
          post({ ...lastView, type: 'RESTORE_VIEW' });
        }
      } else if (
        value.type === 'ROUTE_RESULT' &&
        value.requestId === activeRoute.current
      ) {
        const explanations = {
          ready: '',
          'same-location':
            'Hai buổi học ở cùng một địa điểm; không cần ghép chặng dẫn đường.',
          'unknown-location':
            'Chưa nhận diện đủ hai địa điểm. Hãy mở từng phòng để kiểm tra.',
          'missing-gates':
            'Chưa đủ dữ liệu cổng để dẫn đường giữa hai địa điểm. Bạn vẫn có thể mở từng phòng.',
          unreachable:
            'Dữ liệu bản đồ hiện tại chưa nối được hai địa điểm. Hãy mở từng phòng; chưa có tuyến đường được xác minh.',
        };
        setMessage(explanations[value.status]);
      } else if (value.type === 'GIS_ERROR') {
        setGisSelection(false);
        setMessage(value.message);
      } else if (value.type === 'VIEW_CHANGED') {
        lastView = value;
        setGisUtilityOpen(utilityPath(value.path));
        setGisSelection(value.path !== '/');
      } else if (value.type === 'LOCATION_CHANGED') {
        // A user GIS selection minimizes the academic window without discarding it.
        // Programmatic focus acknowledgements are already suppressed by the child.
        const selected = /^\/(hotspot|scene)\//.test(value.path);
        const utility = utilityPath(value.path);
        setGisUtilityOpen(utility);
        setGisSelection(selected);
        const next = new URL(location.href);
        next.searchParams.delete('from');
        desiredFrom.current = null;
        if (selected || utility) next.searchParams.delete('workspace');
        if (value.roomCode) next.searchParams.set('room', value.roomCode);
        else next.searchParams.delete('room');
        desired.current = value.roomCode ?? null;
        sent.current = value.roomCode ? `|${value.roomCode}` : '';
        setMessage('');
        if (next.href !== location.href)
          router.push(next.pathname + next.search, { scroll: false });
      }
    };
    window.addEventListener('message', receive);
    const timer = setTimeout(() => {
      if (!ready.current) {
        setStatus('error');
        setMessage(
          'Chưa tải được bản đồ. Kiểm tra kết nối rồi thử lại; các công cụ học tập vẫn sử dụng được.',
        );
      }
    }, 35000);
    return () => {
      window.removeEventListener('message', receive);
      clearTimeout(timer);
    };
  }, [attempt, router, sendLocation]);
  useEffect(() => {
    if (!ready.current) return;
    const key = `${from ?? ''}|${room ?? ''}`;
    if (room && sent.current !== key) {
      sent.current = key;
      setMessage('');
      sendLocation(room, from);
    } else if (!room && sent.current) {
      setGisSelection(false);
      sent.current = '';
      activeRoute.current = '';
      setMessage('');
      post({ version: 1, type: 'RESTORE_VIEW', path: '/' });
    }
  }, [room, from, sendLocation]);
  useEffect(() => {
    if (ready.current) post({ version: 1, type: 'SET_THEME', theme });
  }, [theme]);
  const retry = () => {
    ready.current = false;
    sent.current = '';
    setMessage('');
    setStatus('loading');
    setAttempt((v) => v + 1);
  };
  const launch = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    if (!glass.enabled) {
      if (glass.entries.length && href !== '/') {
        event.preventDefault();
        glass.leave(() => router.push(href));
      }
      return;
    }
    if (href === '/') {
      event.preventDefault();
      glass.minimize();
      return;
    }
    event.preventDefault();
    glass.launch(href);
  };
  const focus = (code: string) => {
    // Location + minimization form one history entry; Back restores the tool.
    glass.prepareMinimize();
    setHudCollapsed(true);
    setGisSelection(true);
    const next = new URL(location.href);
    next.searchParams.delete('workspace');
    next.searchParams.delete('from');
    next.searchParams.set('room', code);
    if (next.href !== location.href)
      router.push(next.pathname + next.search, { scroll: false });
    if (room === code && !from && ready.current)
      post({
        version: 1,
        type: 'FOCUS_LOCATION',
        requestId: crypto.randomUUID(),
        roomCode: code,
      });
  };
  const route = (start: string, destination: string) => {
    glass.prepareMinimize();
    setHudCollapsed(true);
    setGisSelection(true);
    const next = new URL(location.href);
    next.searchParams.delete('workspace');
    next.searchParams.set('room', destination);
    next.searchParams.set('from', start);
    if (next.href !== location.href)
      router.push(next.pathname + next.search, { scroll: false });
    if (room === destination && from === start && ready.current)
      sendLocation(destination, start);
  };
  const launchHref = (href: string) => {
    if (glass.enabled) glass.launch(href);
    else if (glass.entries.length) glass.leave(() => router.push(href));
    else router.push(href);
  };
  const hasOtherWorkspaces = glass.entries.some(
    (e) =>
      !dockRoutes.some(
        (href) => navigation.find((n) => n.href === href)?.icon === e.id,
      ),
  );
  return (
    <Dialog.Root open={drawer} onOpenChange={setDrawer}>
      <div className="campus-workspace" data-menu-open={drawer}>
        <a className="skip-link" href="#campus-navigation">
          Đến điều hướng MyUIT
        </a>
        <CampusHeader triggerRef={trigger} />
        <main className="campus-stage" aria-label="Bản đồ campus UIT">
          <h1 className="sr-only">Bản đồ UIT</h1>
          <iframe
            ref={iframe}
            key={attempt}
            title="Bản đồ UIT iMap"
            src="/gis/?embedded=1"
            className="campus-frame"
            allow="fullscreen"
          />
          {status !== 'ready' && (
            <div className="campus-loading" role="status">
              <div>
                <Map size={32} />
                <h2>Bản đồ UIT</h2>
                <p>{status === 'loading' ? 'Đang mở campus 3D…' : message}</p>
                {status === 'loading' ? (
                  <LoaderCircle className="campus-spinner" size={24} />
                ) : (
                  <button className="button primary" onClick={retry}>
                    <RotateCcw size={17} />
                    Thử tải lại
                  </button>
                )}
                <Link
                  href="/dashboard"
                  onClick={(event) => {
                    if (glass.entries.length) {
                      event.preventDefault();
                      glass.leave(() => router.push('/dashboard'));
                    }
                  }}
                >
                  Mở tổng quan học tập
                </Link>
              </div>
            </div>
          )}
          {status === 'ready' && message && (
            <aside className="campus-message" role="alert">
              <p>{message}</p>
              <span>Dùng ô tìm kiếm trên bản đồ để chọn địa điểm khác.</span>
              <button
                aria-label="Đóng thông báo bản đồ"
                onClick={() => setMessage('')}
              >
                <X size={18} />
              </button>
            </aside>
          )}
        </main>
        {status === 'ready' &&
          !glass.visible &&
          !gisUtilityOpen &&
          !gisSelection && (
            <CampusHud
              collapsed={(hudCollapsed ?? mobile) || gisSelection}
              onToggle={() => {
                setGisSelection(false);
                setHudCollapsed(!((hudCollapsed ?? mobile) || gisSelection));
              }}
              launch={launchHref}
              focus={focus}
            />
          )}
        <GlassWorkspaces controller={glass} focus={focus} route={route} />
        <CampusDock
          glass={glass}
          launch={launch}
          setDrawer={setDrawer}
          hasOtherWorkspaces={hasOtherWorkspaces}
        />
        <CampusDrawer
          launch={launch}
          glass={glass}
          setDrawer={setDrawer}
          triggerRef={trigger}
        />
      </div>
    </Dialog.Root>
  );
}
