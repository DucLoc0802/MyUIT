'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  applySeasonalPreferences,
  christmasActive,
  DEFAULT_SEASONAL,
  parseSeasonalPreferences,
  SEASONAL_KEY,
  vietnamSeasonDate,
  type SeasonalPreferences,
} from '@/shell/theme/seasonal';
import { useApp } from '../app-shell/app-provider';
import './styles/seasonal.css';
const CHANGE = 'myuit:seasonal-change';
const defaultSnapshot = JSON.stringify(DEFAULT_SEASONAL);
function snapshot() {
  const d = document.documentElement.dataset;
  return JSON.stringify({
    version: 1,
    mode:
      d.seasonMode === 'on' || d.seasonMode === 'off' ? d.seasonMode : 'auto',
    snowfall: d.seasonSnow !== 'false',
    mascot: d.seasonMascot !== 'false',
  });
}
function subscribe(listener: () => void) {
  const storage = (e: StorageEvent) => {
    if (e.key === SEASONAL_KEY || e.key === null) {
      applySeasonalPreferences(
        parseSeasonalPreferences(e.newValue),
        vietnamSeasonDate(new Date()),
        document.documentElement,
      );
      listener();
    }
  };
  window.addEventListener('storage', storage);
  window.addEventListener(CHANGE, listener);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(CHANGE, listener);
  };
}
function subscribeDate(listener: () => void) {
  const timer = setInterval(listener, 60000);
  document.addEventListener('visibilitychange', listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', listener);
  };
}
function subscribeMotion(listener: () => void) {
  const m = matchMedia('(prefers-reduced-motion: reduce)');
  m.addEventListener('change', listener);
  return () => m.removeEventListener('change', listener);
}
function subscribeVisibility(listener: () => void) {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}
interface SeasonalContextValue {
  preferences: SeasonalPreferences;
  active: boolean;
  falling: boolean;
  message: string;
  update: (patch: Partial<Omit<SeasonalPreferences, 'version'>>) => void;
}
const Context = createContext<SeasonalContextValue>({
  preferences: DEFAULT_SEASONAL,
  active: false,
  falling: false,
  message: '',
  update: () => {},
});
export const useSeasonal = () => useContext(Context);
export function SeasonalProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => defaultSnapshot);
  const date = useSyncExternalStore(
    subscribeDate,
    () => vietnamSeasonDate(new Date()),
    () => '',
  );
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => true,
  );
  const visible = useSyncExternalStore(
    subscribeVisibility,
    () => !document.hidden,
    () => false,
  );
  const { preferences: appPreferences, user } = useApp();
  const preferences = parseSeasonalPreferences(raw),
    active = christmasActive(preferences.mode, date);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (date)
      applySeasonalPreferences(
        parseSeasonalPreferences(raw),
        date,
        document.documentElement,
      );
  }, [raw, date]);
  function update(patch: Partial<Omit<SeasonalPreferences, 'version'>>) {
    const next = { ...parseSeasonalPreferences(snapshot()), ...patch };
    applySeasonalPreferences(
      next,
      vietnamSeasonDate(new Date()),
      document.documentElement,
    );
    try {
      localStorage.setItem(SEASONAL_KEY, JSON.stringify(next));
      setMessage('');
    } catch {
      setMessage(
        'Trình duyệt chưa lưu được tùy chọn. Thay đổi vẫn áp dụng trong phiên này.',
      );
    }
    window.dispatchEvent(new Event(CHANGE));
  }
  return (
    <Context.Provider
      value={{
        preferences,
        active,
        falling:
          !!user &&
          active &&
          preferences.snowfall &&
          visible &&
          !reduced &&
          !appPreferences.reducedMotion,
        message,
        update,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function SeasonalSettings() {
  const { preferences, active, update, message } = useSeasonal();
  return (
    <section className="panel live-panel seasonal-settings">
      <div className="seasonal-settings-heading">
        <h2>Hiệu ứng theo mùa</h2>
        <span className="seasonal-status">
          {active ? 'Noel đang bật' : 'Giao diện thường'}
        </span>
      </div>
      <label>
        Chế độ Noel
        <select
          value={preferences.mode}
          onChange={(e) =>
            update({ mode: e.target.value as SeasonalPreferences['mode'] })
          }
        >
          <option value="auto">Tự động</option>
          <option value="on">Bật</option>
          <option value="off">Tắt</option>
        </select>
      </label>
      <div className="seasonal-options">
        <label>
          <span>
            Tuyết rơi
            <small>
              Tuyết nhẹ trên viền công cụ ở campus và nền các trang học tập.
            </small>
          </span>
          <input
            type="checkbox"
            aria-label="Tuyết rơi"
            checked={preferences.snowfall}
            disabled={!active}
            onChange={(e) => update({ snowfall: e.target.checked })}
          />
        </label>
        <label>
          <span>
            Hiển thị người tuyết<small>Người bạn nhỏ ở góc Tổng quan.</small>
          </span>
          <input
            type="checkbox"
            aria-label="Hiển thị người tuyết"
            checked={preferences.mascot}
            disabled={!active}
            onChange={(e) => update({ mascot: e.target.checked })}
          />
        </label>
      </div>
      {message && (
        <p className="field-help" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
