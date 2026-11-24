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
import dynamic from 'next/dynamic';
import { Modal } from '@/components/ui';
import {
  localWriteIsPending,
  subscribeUpdateSafety,
  updateIsSafe,
} from '@/lib/update-safety';
import { useConnectivity } from '@/shell/pwa/connectivity';
import { AuthorDialog } from '@/shell/navigation/author-dialog';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { GlassWorkspaces } from '../../shell/glass-workspace/glass-workspaces';
import '../../shell/glass-workspace/styles/glass-workspaces.css';
import { useAppearance } from '../../shell/theme/appearance-provider';
import { CampusHud } from './campus-hud';
import { setHomePresentation } from '@/shell/navigation/home-presentation';
import { useApp } from '@/shell/app-shell/app-provider';
import './styles/campus-workspace.css';

const Services = dynamic(() =>
  import('./campus-services').then((module) => module.CampusServices),
);
// One small session snapshot, no hidden renderer and no personal database reads.
let lastView: Extract<CampusMessage, { type: 'VIEW_CHANGED' }> | null = null;
const utilityPath = (path: string) =>
  /^\/(?:uit|imap|schedule|transport)$/.test(path);
const compactMap = '(max-width: 767px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)';
const subscribeMobile = (callback: () => void) => {
  const media = window.matchMedia(compactMap);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};
export function CampusWorkspace({
  connectionLost,
  onOfflineExit,
}: {
  connectionLost: boolean;
  onOfflineExit: (href: string | null) => void;
}) {
  const { busy, preferences } = useApp();
  const { checkAgain } = useConnectivity();
  const reduced = preferences.reducedMotion;
  const glass = useGlassWorkspaces();
  const safe = useSyncExternalStore(
    subscribeUpdateSafety,
    () => updateIsSafe('glass-session'),
    () => true,
  );
  const fallbackSent = useRef(false);
  const retained = glass.entries[0];
  const visible = glass.visible;
  const finishOffline = useEffectEvent(() => {
    if (fallbackSent.current) return;
    if (busy || glass.hasUnsavedChanges()) {
      if (retained && !visible) glass.revealRetained();
      return;
    }
    fallbackSent.current = true;
    onOfflineExit(
      visible
        ? visible.href + (visible.search ? '?' + visible.search : '')
        : null,
    );
  });
  useEffect(() => {
    if (connectionLost) finishOffline();
  }, [connectionLost, safe, busy, retained, visible]);
  const mobile = useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(compactMap).matches,
    () => true,
  );
  const [hudCollapsed, setHudCollapsed] = useState<boolean | null>(null);
  const [gisSelection, setGisSelection] = useState(false);
  const [gisUtilityOpen, setGisUtilityOpen] = useState(false);
  const [overlay, setOverlay] = useState<
    'navigation' | 'authors' | 'authors-closed' | null
  >(null);
  const drawer = overlay === 'navigation';
  const authors = overlay === 'authors';
  const setDrawer = (open: boolean) =>
    setOverlay((active) =>
      open ? 'navigation' : active === 'navigation' ? null : active,
    );
  const [services, setServices] = useState(false);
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
  const currentReduced = useRef(reduced);
  const servicesOpen = services || glass.visible?.id === 'services';
  const currentServicesOpen = useRef(servicesOpen);
  useEffect(() => {
    desired.current = room;
    desiredFrom.current = from;
    currentTheme.current = theme;
    currentReduced.current = reduced;
    currentServicesOpen.current = servicesOpen;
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
  const openServices = useEffectEvent(() => {
    if (glass.enabled) glass.launch('/campus-services');
    else setServices(true);
  });
  const verifyAfterFailure = useEffectEvent(() => checkAgain());
  useEffect(() => {
    if (connectionLost) return;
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
        post({
          version: 1,
          type: 'SET_REDUCED_MOTION',
          reduced: currentReduced.current,
        });
        post({
          version: 1,
          type: 'CAMPUS_SERVICES_STATE',
          open: currentServicesOpen.current,
        });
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
      } else if (value.type === 'OPEN_CAMPUS_SERVICES' && ready.current) {
        openServices();
      } else if (value.type === 'GIS_RESOURCE_ERROR') {
        ready.current = false;
        setStatus('error');
        setMessage(
          'Chưa tải được tài nguyên Bản đồ 3D. Bạn có thể thử lại hoặc mở Tổng quan.',
        );
        verifyAfterFailure();
      } else if (value.type === 'GIS_ERROR') {
        setGisSelection(false);
        setMessage(value.message);
      } else if (value.type === 'VIEW_CHANGED') {
        if (!ready.current) return;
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
        verifyAfterFailure();
        setMessage(
          'Chưa tải được bản đồ. Kiểm tra kết nối rồi thử lại; các công cụ học tập vẫn sử dụng được.',
        );
      }
    }, 35000);
    return () => {
      window.removeEventListener('message', receive);
      clearTimeout(timer);
      ready.current = false;
      sent.current = '';
      activeRoute.current = '';
    };
  }, [attempt, connectionLost, router, sendLocation]);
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
  useEffect(() => {
    if (ready.current)
      post({ version: 1, type: 'SET_REDUCED_MOTION', reduced });
  }, [reduced]);
  useEffect(() => {
    if (ready.current)
      post({ version: 1, type: 'CAMPUS_SERVICES_STATE', open: servicesOpen });
  }, [servicesOpen]);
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
    if (connectionLost) return;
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
    if (connectionLost) return;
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
  function switchHome() {
    if (busy || localWriteIsPending()) return;
    glass.leave(() => {
      if (localWriteIsPending()) return;
      if (location.pathname === '/') window.history.replaceState(null, '', '/');
      else router.replace('/', { scroll: false });
      setHomePresentation('overview');
    });
  }
  const hasOtherWorkspaces = glass.entries.some(
    (e) =>
      !dockRoutes.some(
        (href) => navigation.find((n) => n.href === href)?.icon === e.id,
      ),
  );
  return (
    <Dialog.Root open={drawer} onOpenChange={setDrawer}>
      <div
        className="campus-workspace"
        data-menu-open={drawer}
        data-presentation="map"
        data-connection-lost={connectionLost}
      >
        {!connectionLost && (
          <a className="skip-link" href="#campus-navigation">
            Đến điều hướng MyUIT
          </a>
        )}
        {!connectionLost && (
          <CampusHeader triggerRef={trigger} onSwitch={switchHome} />
        )}
        <main className="campus-stage" aria-label="Bản đồ campus UIT">
          <h1 className="sr-only">Bản đồ UIT</h1>
          {!connectionLost && (
            <iframe
              ref={iframe}
              key={attempt}
              title="Bản đồ UIT iMap"
              src="/gis/?embedded=1"
              className="campus-frame"
              allow="fullscreen"
            />
          )}
          {connectionLost && (
            <p className="campus-offline-protected" role="status">
              Bản đồ 3D đã tạm dừng. Hãy lưu hoặc đóng bản nháp để tiếp tục
              trong Tổng quan.
            </p>
          )}
          {!connectionLost && status !== 'ready' && (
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
          {!connectionLost && status === 'ready' && message && (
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
        {!connectionLost &&
          status === 'ready' &&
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
        <GlassWorkspaces
          controller={glass}
          focus={focus}
          route={route}
          protectedOffline={connectionLost}
        />
        {!connectionLost && (
          <CampusDock
            glass={glass}
            launch={launch}
            setDrawer={setDrawer}
            hasOtherWorkspaces={hasOtherWorkspaces}
          />
        )}
        {!connectionLost && (
          <CampusDrawer
            launch={launch}
            glass={glass}
            setDrawer={setDrawer}
            triggerRef={trigger}
            onAuthors={() => setOverlay('authors')}
            authorHandoff={authors || overlay === 'authors-closed'}
          />
        )}
        <AuthorDialog
          open={authors && !connectionLost}
          onOpenChange={(open) =>
            setOverlay(open ? 'authors' : 'authors-closed')
          }
          trigger={trigger}
        />
        <Modal
          open={services && !connectionLost}
          onOpenChange={setServices}
          title="Dịch vụ sinh viên"
          description="Tìm phòng ban và mở địa điểm trong bản đồ UIT."
        >
          {services && (
            <Services
              embedded
              onFocus={(code) => {
                setServices(false);
                focus(code);
              }}
            />
          )}
        </Modal>
      </div>
    </Dialog.Root>
  );
}
