'use client';
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useApp } from '../app-shell/app-provider';
import { updateIsSafe } from '@/lib/update-safety';
import { connectionUnavailable, useConnectivity } from './connectivity';
import '../../features/calendar/calendar-features.css';
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
const InstallPanelContext = createContext<ReactNode>(null);
const PwaNoticeContext = createContext(false);
export function usePwaNoticeBlocked() {
  return useContext(PwaNoticeContext);
}
export function PwaSettings() {
  return useContext(InstallPanelContext);
}
export function PwaClient({ children }: { children: ReactNode }) {
  const { busy } = useApp();
  const { state: connection } = useConnectivity();
  const offline = connectionUnavailable(connection);
  const isOffline = useEffectEvent(() => offline);
  const [ready, setReady] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [later, setLater] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const requested = useRef(false);
  useEffect(() => {
    if (
      process.env.NODE_ENV !== 'production' ||
      !('serviceWorker' in navigator)
    )
      return;
    let active = true;
    let registration: ServiceWorkerRegistration | null = null;
    let registering = false;
    let checking = false;
    const verify = async (repair = false) => {
      const controller = navigator.serviceWorker.controller;
      if (!controller || checking) return;
      checking = true;
      if (repair) setPreparing(true);
      try {
        const result = await new Promise<{ ready: boolean }>(
          (resolve, reject) => {
            const channel = new MessageChannel();
            const timeout = setTimeout(
              () => {
                channel.port1.close();
                reject(new Error('timeout'));
              },
              repair ? 60000 : 10000,
            );
            channel.port1.onmessage = (event) => {
              clearTimeout(timeout);
              channel.port1.close();
              resolve(event.data);
            };
            controller.postMessage(
              { type: repair ? 'REPAIR_OFFLINE' : 'CHECK_OFFLINE' },
              [channel.port2],
            );
          },
        );
        if (active) {
          setReady(result.ready);
          setError(
            result.ready
              ? ''
              : 'Bộ nhớ ngoại tuyến chưa đầy đủ. Kết nối mạng rồi chọn Chuẩn bị ngoại tuyến.',
          );
        }
      } catch {
        if (active) {
          setReady(false);
          setError(
            'Chưa xác minh được tài nguyên ngoại tuyến. Hãy kết nối mạng và tải lại khi đã lưu dữ liệu.',
          );
        }
      } finally {
        checking = false;
        if (active) setPreparing(false);
      }
    };
    const installPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', installPrompt);
    const changed = () => {
      void verify();
      if (requested.current) {
        if (updateIsSafe() && !document.querySelector('[role="dialog"]'))
          window.location.reload();
        else {
          requested.current = false;
          setUpdating(false);
          setError(
            'Đã đổi phiên bản nền. Hãy lưu thay đổi rồi tải lại trang khi sẵn sàng.',
          );
        }
      }
    };
    const message = (e: MessageEvent) => {
      if (e.data?.type === 'UPDATE_BLOCKED') {
        requested.current = false;
        setUpdating(false);
        setError('Hãy đóng các tab MyUIT khác rồi thử cập nhật.');
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', changed);
    navigator.serviceWorker.addEventListener('message', message);
    const register = () => {
      if (registering || !active) return;
      registering = true;
      if (!navigator.serviceWorker.controller) setPreparing(true);
      void navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((r) => {
          if (!active) return;
          registration = r;
          if (r.waiting) setWaiting(r.waiting);
          if (r.installing && !navigator.serviceWorker.controller)
            setPreparing(true);
          else setPreparing(false);
          r.addEventListener('updatefound', () => {
            const worker = r.installing;
            if (!navigator.serviceWorker.controller) setPreparing(true);
            worker?.addEventListener('statechange', () => {
              if (
                active &&
                (worker.state === 'redundant' || worker.state === 'activated')
              )
                setPreparing(false);
              if (
                active &&
                worker.state === 'redundant' &&
                !navigator.serviceWorker.controller
              )
                setError(
                  'Chưa tải đủ tài nguyên ngoại tuyến. Kết nối mạng rồi chọn Chuẩn bị ngoại tuyến để thử lại.',
                );
              if (
                active &&
                worker.state === 'redundant' &&
                navigator.serviceWorker.controller
              )
                setError(
                  'Chưa tải được phiên bản mới. Phiên bản hiện tại vẫn sử dụng được.',
                );
              if (
                active &&
                worker.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                setWaiting(r.waiting ?? worker);
                setLater(false);
              }
            });
          });
          void navigator.serviceWorker.ready.then(() => {
            if (active) void verify();
          });
        })
        .catch(() => {
          if (active) {
            setPreparing(false);
            setError(
              'Chưa chuẩn bị được bộ nhớ ngoại tuyến. Hãy thử lại khi có mạng.',
            );
          }
        })
        .finally(() => {
          registering = false;
        });
    };
    register();
    const check = () => {
      if (!isOffline()) void registration?.update().catch(() => {});
      void verify();
    };
    const reconnect = () => {
      if (navigator.serviceWorker.controller) void verify(true);
      else if (registration) void registration.update().catch(register);
      else register();
    };
    window.addEventListener('online', reconnect);
    const prepare = reconnect;
    window.addEventListener('myuit:prepare-offline', prepare);
    // Full documents are precached per build. Avoid uncached RSC requests on
    // offline link navigation; this is explicit user navigation, never an update reload.
    const navigateOffline = (event: MouseEvent) => {
      if (
        !isOffline() ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.defaultPrevented
      )
        return;
      const link = (event.target as Element | null)?.closest?.(
        'a[href]',
      ) as HTMLAnchorElement | null;
      if (!link || link.download || (link.target && link.target !== '_self'))
        return;
      const target = new URL(link.href, location.href);
      if (
        target.origin !== location.origin ||
        target.hash ||
        !/^\/(?:dashboard|campus-map|campus-services|calendar|registration-plans|academic|goals(?:\/[^/]+)?|courses(?:\/[^/]+)?|study|study-resources|settings)?$/.test(
          target.pathname,
        )
      )
        return;
      if (link.closest('.glass-window') && !updateIsSafe('glass-session'))
        return;
      event.preventDefault();
      event.stopPropagation();
      location.assign(target.href);
    };
    document.addEventListener('click', navigateOffline, true);
    const timer = setInterval(check, 30 * 60000);
    window.addEventListener('focus', check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('beforeinstallprompt', installPrompt);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', reconnect);
      window.removeEventListener('myuit:prepare-offline', prepare);
      document.removeEventListener('click', navigateOffline, true);
      navigator.serviceWorker.removeEventListener('controllerchange', changed);
      navigator.serviceWorker.removeEventListener('message', message);
    };
  }, []);
  const installPanel = (
    <section className="upcoming-section">
      <h2>Cài MyUIT trên thiết bị</h2>
      {waiting && later && (
        <button className="button secondary" onClick={() => setLater(false)}>
          Xem phiên bản mới đang chờ
        </button>
      )}
      <p role="status">
        {ready
          ? 'Sẵn sàng sử dụng ngoại tuyến. Bản đồ 3D vẫn cần Internet.'
          : preparing
            ? 'Đang chuẩn bị tài nguyên học tập…'
            : 'Cần mở ứng dụng trực tuyến để tải tài nguyên trước khi dùng ngoại tuyến.'}
      </p>
      {!ready && (
        <button
          className="button secondary"
          disabled={connection !== 'online' || preparing}
          onClick={() =>
            window.dispatchEvent(new Event('myuit:prepare-offline'))
          }
        >
          Chuẩn bị ngoại tuyến
        </button>
      )}
      {install ? (
        <button
          className="button secondary"
          onClick={async () => {
            await install.prompt();
            await install.userChoice;
            setInstall(null);
          }}
        >
          Cài ứng dụng MyUIT
        </button>
      ) : (
        <p className="field-help">
          Nếu trình duyệt hỗ trợ, dùng mục cài ứng dụng trong menu. Trên
          iPhone/iPad: mở bằng Safari, chọn Chia sẻ → Thêm vào Màn hình chính.
        </p>
      )}
      <p className="field-help">
        Cài đặt không tạo đồng bộ đám mây. Hãy tiếp tục sao lưu JSON/TXT; bộ nhớ
        có thể bị hệ điều hành hoặc trình duyệt thu hồi.
      </p>
      {error && !waiting && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
  return (
    <InstallPanelContext.Provider value={installPanel}>
      <PwaNoticeContext.Provider value={(!!waiting && !later) || updating}>
        {offline &&
          typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).has(
            'offline-unavailable',
          ) && (
            <p role="status" className="info-callout">
              Trang chi tiết này chưa được tải để dùng ngoại tuyến. Đã mở danh
              sách có sẵn; dữ liệu trên thiết bị vẫn được giữ.
            </p>
          )}
        {children}
        {waiting && !later && (
          <aside className="pwa-notice" aria-label="Cập nhật MyUIT">
            <strong>Đã có phiên bản MyUIT mới</strong>
            <p className="field-help">
              Lưu mọi thay đổi và đóng các tab MyUIT khác trước khi cập nhật.
            </p>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button secondary"
                disabled={updating}
                onClick={() => setLater(true)}
              >
                Để sau
              </button>
              <button
                className="button primary"
                disabled={updating}
                onClick={() => {
                  if (
                    busy ||
                    !updateIsSafe() ||
                    document.querySelector('[role="dialog"]')
                  ) {
                    setError(
                      'Bạn đang chỉnh sửa hoặc lưu dữ liệu. Hãy lưu và đóng biểu mẫu trước khi cập nhật.',
                    );
                    return;
                  }
                  setError('');
                  requested.current = true;
                  setUpdating(true);
                  waiting.postMessage({ type: 'ACTIVATE_SAFELY' });
                }}
              >
                Cập nhật
              </button>
            </div>
          </aside>
        )}
        {updating && (
          <div className="pwa-updating" role="status">
            Đang cập nhật ứng dụng…
          </div>
        )}
      </PwaNoticeContext.Provider>
    </InstallPanelContext.Provider>
  );
}
