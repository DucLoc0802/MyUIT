'use client';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CalendarDays,
  Gift,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import { CURRENT_RELEASE, RELEASE_NOTES } from '@/config/release-notes';
import {
  parseReleasePreferences,
  parseReleaseSession,
  releasePreferencesAfterDismiss,
  shouldAnnounceRelease,
  RELEASE_PREFERENCES_KEY,
  RELEASE_SESSION_KEY,
} from '@/lib/release-preferences';
import { updateIsSafe } from '@/lib/update-safety';
import { useApp } from './app-provider';
import { usePwaNoticeBlocked } from './pwa-client';
import { Modal } from './ui';
import './release-experience.css';

interface ReleaseContextValue {
  open: (history?: boolean) => void;
  blocked: boolean;
  message: string;
}
const Context = createContext<ReleaseContextValue | null>(null);
function storedPreferences() {
  try {
    return parseReleasePreferences(
      localStorage.getItem(RELEASE_PREFERENCES_KEY),
    );
  } catch {
    return parseReleasePreferences(null);
  }
}
const icons = {
  winter: Snowflake,
  settings: SlidersHorizontal,
  gift: Gift,
  calendar: CalendarDays,
};
export function ReleaseExperience({ children }: { children: ReactNode }) {
  const { user, busy, notify } = useApp();
  const pwaBlocked = usePwaNoticeBlocked();
  const [mode, setMode] = useState<'current' | 'history' | null>(null);
  const [suppress, setSuppress] = useState(false);
  const [message, setMessage] = useState('');
  const dismissed = useRef(new Set<string>());
  const manual = useRef(false);
  const preferences = useRef(parseReleasePreferences(null));
  const automaticBlocked = !user || busy || pwaBlocked;
  useEffect(() => {
    if (automaticBlocked || mode) return;
    preferences.current = storedPreferences();
    try {
      for (const id of parseReleaseSession(
        sessionStorage.getItem(RELEASE_SESSION_KEY),
      ))
        dismissed.current.add(id);
    } catch {
      /* In-memory fallback lasts for this mounted app session. */
    }
    if (
      !shouldAnnounceRelease(CURRENT_RELEASE.id, preferences.current, [
        ...dismissed.current,
      ])
    )
      return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      const focused = document.activeElement;
      if (
        document.hidden ||
        !updateIsSafe() ||
        document.querySelector(
          '[role="dialog"],.data-loading-overlay,.pwa-notice,.pwa-updating',
        ) ||
        focused?.matches('input,textarea,select,[contenteditable="true"]')
      ) {
        timer = setTimeout(check, 250);
        return;
      }
      preferences.current = storedPreferences();
      if (
        shouldAnnounceRelease(CURRENT_RELEASE.id, preferences.current, [
          ...dismissed.current,
        ])
      ) {
        manual.current = false;
        setSuppress(false);
        setMode('current');
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      // Open on the next task after hydration, with no reading/idle delay.
      timer = setTimeout(check, 0);
    };
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('focusout', schedule);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('focusout', schedule);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [automaticBlocked, mode]);
  useEffect(() => {
    // A PWA notice takes priority. Retry announcement through the safety gate
    // after it is deferred, rather than restoring an interrupted dialog directly.
    const observer = new MutationObserver(() => {
      if (document.querySelector('.pwa-notice,.pwa-updating')) setMode(null);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.key === RELEASE_PREFERENCES_KEY) {
        preferences.current = parseReleasePreferences(event.newValue);
        if (
          !manual.current &&
          preferences.current.suppressed.includes(CURRENT_RELEASE.id)
        ) {
          dismissed.current.add(CURRENT_RELEASE.id);
          setMode(null);
        }
      }
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  function open(history = false) {
    if (
      automaticBlocked ||
      !updateIsSafe() ||
      document.querySelector('[role="dialog"]')
    ) {
      setMessage(
        'Hãy hoàn tất thao tác đang mở trước khi xem thông báo cập nhật.',
      );
      return;
    }
    manual.current = true;
    preferences.current = storedPreferences();
    setSuppress(preferences.current.suppressed.includes(CURRENT_RELEASE.id));
    setMode(history ? 'history' : 'current');
    setMessage('');
  }
  function close() {
    dismissed.current.add(CURRENT_RELEASE.id);
    let persistent = true;
    try {
      sessionStorage.setItem(
        RELEASE_SESSION_KEY,
        JSON.stringify([...dismissed.current].slice(-50)),
      );
    } catch {
      persistent = false;
    }
    let latest = preferences.current;
    try {
      latest = parseReleasePreferences(
        localStorage.getItem(RELEASE_PREFERENCES_KEY),
      );
    } catch {
      /* Retain this session's last preference. */
    }
    preferences.current = releasePreferencesAfterDismiss(
      latest,
      CURRENT_RELEASE.id,
      suppress,
    );
    try {
      localStorage.setItem(
        RELEASE_PREFERENCES_KEY,
        JSON.stringify(preferences.current),
      );
    } catch {
      persistent = false;
    }
    if (!persistent) {
      setMessage(
        'Trình duyệt chưa lưu được tùy chọn; lựa chọn chỉ được giữ trong phiên đang mở.',
      );
      notify(
        'Chưa lưu được tùy chọn thông báo; lựa chọn vẫn được giữ trong phiên này.',
      );
    }
    setMode(null);
  }
  const openDialog = mode !== null && !pwaBlocked;
  return (
    <Context.Provider value={{ open, blocked: automaticBlocked, message }}>
      {children}
      {openDialog && (
        <Modal
          open
          title={mode === 'history' ? 'Lịch sử cập nhật' : 'MyUIT có gì mới?'}
          description={`Phiên bản ${CURRENT_RELEASE.version} · Bản cập nhật đang dùng`}
          onOpenChange={(value) => {
            if (!value) close();
          }}
          footer={
            <div className="release-footer">
              <label className="release-suppression">
                <input
                  type="checkbox"
                  checked={suppress}
                  onChange={(e) => setSuppress(e.target.checked)}
                />
                Không hiển thị lại thông báo này
              </label>
              <button className="button primary" onClick={close}>
                Đã hiểu
              </button>
            </div>
          }
        >
          <div className="release-note-body">
            {mode === 'current' ? (
              <>
                <span className="release-emblem" aria-hidden="true">
                  <Sparkles size={23} />
                </span>
                <p className="release-intro">{CURRENT_RELEASE.title}</p>
                <ul className="release-highlights">
                  {CURRENT_RELEASE.highlights.map((item) => {
                    const Icon = icons[item.icon];
                    return (
                      <li key={item.id}>
                        <Icon size={20} aria-hidden="true" />
                        <span>{item.text}</span>
                      </li>
                    );
                  })}
                </ul>
                <button
                  className="release-history-link"
                  onClick={() => setMode('history')}
                >
                  Xem tất cả thay đổi
                </button>
              </>
            ) : (
              RELEASE_NOTES.map((release) => (
                <section className="release-history-entry" key={release.id}>
                  <h3>Phiên bản {release.version}</h3>
                  <p>{release.title}</p>
                  <ul>
                    {release.highlights.map((item) => (
                      <li key={item.id}>{item.text}</li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
        </Modal>
      )}
    </Context.Provider>
  );
}
export function ReleaseSettings() {
  const release = useContext(Context);
  if (!release) return null;
  return (
    <section className="panel live-panel release-settings">
      <div>
        <h2>Có gì mới trong MyUIT</h2>
        <p className="muted">
          Phiên bản {CURRENT_RELEASE.version} · Xem lại các thay đổi đi kèm ứng
          dụng.
        </p>
      </div>
      <div className="form-actions">
        <button
          className="button secondary winter-button"
          disabled={release.blocked}
          onClick={() => release.open()}
        >
          Xem bản cập nhật
        </button>
        <button
          className="button secondary"
          disabled={release.blocked}
          onClick={() => release.open(true)}
        >
          Lịch sử cập nhật
        </button>
      </div>
      {release.message && (
        <p className="field-help" role="status">
          {release.message}
        </p>
      )}
    </section>
  );
}
