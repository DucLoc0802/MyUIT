'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useApp } from './app-provider';
import { updateIsSafe } from '@/lib/update-safety';
import './calendar-features.css';
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
const InstallPanelContext = createContext<ReactNode>(null);
const PwaNoticeContext = createContext(false);
export function usePwaNoticeBlocked() { return useContext(PwaNoticeContext); }
export function PwaSettings() {
  return useContext(InstallPanelContext);
}
export function PwaClient({ children }: { children: ReactNode }) {
  const { busy } = useApp();
  const [offline, setOffline] = useState(false);
  const [ready, setReady] = useState(false);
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
    const status = () => {
      if (active) setOffline(!navigator.onLine);
    };
    status();
    window.addEventListener('online', status);
    window.addEventListener('offline', status);
    const installPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', installPrompt);
    const changed = () => {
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
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((r) => {
        if (!active) return;
        registration = r;
        if (r.waiting) setWaiting(r.waiting);
        r.addEventListener('updatefound', () => {
          const worker = r.installing;
          worker?.addEventListener('statechange', () => {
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
          if (active) setReady(true);
        });
      })
      .catch(() => {
        if (active)
          setError(
            'Chưa chuẩn bị được bộ nhớ ngoại tuyến. Hãy thử lại khi có mạng.',
          );
      });
    const check = () => {
      if (navigator.onLine) void registration?.update().catch(() => {});
    };
    const timer = setInterval(check, 30 * 60000);
    window.addEventListener('focus', check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('online', status);
      window.removeEventListener('offline', status);
      window.removeEventListener('beforeinstallprompt', installPrompt);
      window.removeEventListener('focus', check);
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
      <p>
        {ready
          ? 'Đã chuẩn bị tài nguyên ứng dụng cho lần dùng ngoại tuyến.'
          : 'Cần mở ứng dụng trực tuyến để tải tài nguyên trước khi dùng ngoại tuyến.'}
      </p>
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
      <PwaNoticeContext.Provider value={!!waiting && !later || updating}>
      {offline && (
        <div className="offline-status" role="status">
          Đang ngoại tuyến · dữ liệu vẫn lưu trên thiết bị. Trang và tài nguyên
          chưa tải có thể không mở được; liên kết tài liệu bên ngoài cần mạng.
        </div>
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
