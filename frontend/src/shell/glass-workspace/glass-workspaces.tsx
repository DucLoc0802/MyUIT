'use client';
import { navigation } from '@/shell/navigation/routes';
import { ExternalLink, Maximize2, Minimize2, Minus, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { Activity, useLayoutEffect, useRef, type MouseEvent } from 'react';
import { Modal } from '../../components/ui';
import { CampusHud } from '../../features/campus/campus-hud';
import { campusIcons } from '../navigation/icons';
import { WinterChromeSnow } from '../theme/seasonal-art';
import { GlassLocation } from './glass-context';
import type {
  GlassWorkspaceController,
  WorkspaceExit,
} from './use-glass-workspaces';
import { moduleFor } from './workspace.model';
import { playMotion } from '../motion';

const loading = () => <p role="status">Đang mở công cụ…</p>;
const Services = dynamic(
  () =>
    import('../../features/campus/campus-services').then(
      (m) => m.CampusServices,
    ),
  { loading },
);
const Calendar = dynamic(
  () =>
    import('../../features/calendar/calendar-view').then((m) => m.CalendarView),
  { loading },
);
const Plans = dynamic(
  () =>
    import('../../features/registration/plans-view').then((m) => m.PlansView),
  {
    loading,
  },
);
const Academic = dynamic(
  () =>
    import('../../features/academic-planner/academic-view').then(
      (m) => m.AcademicView,
    ),
  { loading },
);
const Catalog = dynamic(
  () =>
    import('../../features/course-catalog/course-catalog').then(
      (m) => m.CourseCatalog,
    ),
  { loading },
);
const Course = dynamic(
  () =>
    import('../../features/course-catalog/course-catalog').then(
      (m) => m.CourseDetail,
    ),
  { loading },
);
const Goals = dynamic(
  () =>
    import('../../features/learning-goals/goals-view').then((m) => m.GoalsView),
  {
    loading,
  },
);
const Goal = dynamic(
  () =>
    import('../../features/learning-goals/goals-view').then(
      (m) => m.GoalDetail,
    ),
  {
    loading,
  },
);
const Resources = dynamic(
  () =>
    import('../../features/study-resources/study-resources').then(
      (m) => m.StudyResources,
    ),
  { loading },
);
const Settings = dynamic(
  () =>
    import('../../features/settings/settings-view').then((m) => m.SettingsView),
  { loading },
);
const Study = dynamic(
  () =>
    import('../../features/study-workspace/study-workspace').then(
      (m) => m.StudyWorkspace,
    ),
  { loading },
);
const Dashboard = dynamic(
  () => import('../../features/dashboard/dashboard').then((m) => m.Dashboard),
  { loading },
);

export function GlassWorkspaces({
  controller: c,
  focus,
  route,
  protectedOffline = false,
}: {
  controller: GlassWorkspaceController;
  focus: (room: string) => void;
  route: (from: string, to: string) => void;
  protectedOffline?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const windowRef = useRef<HTMLElement>(null);
  const visibleId = c.visible?.id,
    expanded = c.visible?.expanded;
  const previousWindow = useRef({ id: visibleId, expanded });
  useLayoutEffect(() => {
    const node = windowRef.current;
    if (!visibleId || !node) return;
    heading.current?.focus({ preventScroll: true });
    const animation = playMotion(
      node,
      [
        { transform: 'translateY(16px) scale(.985)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      '--motion-window',
    );
    return () => animation?.cancel();
  }, [visibleId]);
  useLayoutEffect(() => {
    const previous = previousWindow.current;
    previousWindow.current = { id: visibleId, expanded };
    const node = windowRef.current;
    if (!node || previous.id !== visibleId || previous.expanded === expanded)
      return;
    const animation = playMotion(
      node,
      [
        {
          transform: expanded
            ? 'translateY(6px) scale(.985)'
            : 'translateY(-4px) scale(1.015)',
          opacity: 0.86,
        },
        { transform: 'none', opacity: 1 },
      ],
      '--motion-resize',
    );
    return () => animation?.cancel();
  }, [expanded, visibleId]);

  const animateExit: WorkspaceExit = (kind, done) => {
    const node = windowRef.current;
    if (!node) return;
    const animation = playMotion(
      node,
      [
        { transform: 'none', opacity: 1 },
        {
          transform:
            kind === 'minimize'
              ? 'translateY(22px) scale(.965)'
              : 'translateY(12px) scale(.99)',
          opacity: 0,
        },
      ],
      '--motion-exit',
      '--motion-ease-in',
    );
    if (!animation) return;
    node.inert = true;
    node.dataset.exiting = kind;
    let cancelled = false;
    const reset = () => {
      node.inert = false;
      delete node.dataset.exiting;
    };
    const commit = () => {
      if (cancelled) return;
      reset();
      done();
    };
    void animation.finished.then(commit, commit);
    return () => {
      cancelled = true;
      animation.cancel();
      reset();
    };
  };
  function intercept(event: MouseEvent, moduleId: string) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const anchor = (event.target as HTMLElement).closest('a');
    if (!anchor || anchor.target || anchor.download) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin) return;
    if (moduleId === 'study' && /^\/goals(?:\/[^/]+)?$/.test(url.pathname))
      return;
    const room = url.searchParams.get('room');
    if ((url.pathname === '/' || url.pathname === '/campus-map') && room) {
      event.preventDefault();
      event.stopPropagation();
      const from = url.searchParams.get('from');
      if (from) route(from, room);
      else focus(room);
      return;
    }
    if (moduleFor(url.pathname)) {
      event.preventDefault();
      event.stopPropagation();
      c.launch(url.pathname + url.search);
    }
  }
  return (
    <>
      {c.entries.map((entry) => {
        const entryModule = navigation.find((n) => n.icon === entry.id)!;
        const Icon = campusIcons[entryModule.icon];
        const showing = c.enabled && c.active === entry.id;
        const detail = entry.href.slice(entryModule.href.length + 1);
        return (
          <Activity key={entry.id} mode={showing ? 'visible' : 'hidden'}>
            <section
              className="glass-window"
              ref={showing ? windowRef : undefined}
              data-expanded={entry.expanded}
              data-module={entry.id}
              role="region"
              aria-label={`Cửa sổ ${entryModule.label}`}
              onClickCapture={(event) => intercept(event, entry.id)}
              onWheel={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <header className="glass-titlebar">
                <WinterChromeSnow />
                <Icon size={18} aria-hidden="true" />
                <h2 ref={showing ? heading : undefined} tabIndex={-1}>
                  {entryModule.label}
                </h2>
                <button
                  aria-label="Thu nhỏ cửa sổ"
                  data-window-action="minimize"
                  hidden={protectedOffline}
                  onClick={() => c.minimize(animateExit)}
                >
                  <Minus size={18} />
                </button>
                <button
                  aria-label={
                    entry.expanded ? 'Khôi phục kích thước' : 'Mở rộng cửa sổ'
                  }
                  data-window-action="resize"
                  onClick={c.toggleSize}
                >
                  {entry.expanded ? (
                    <Minimize2 size={18} />
                  ) : (
                    <Maximize2 size={18} />
                  )}
                </button>
                <button
                  aria-label="Đóng cửa sổ"
                  data-window-action="close"
                  onClick={() => c.close(animateExit)}
                >
                  <X size={19} />
                </button>
              </header>
              <div className="glass-content">
                <GlassLocation.Provider
                  value={{
                    search: entry.search,
                    update: (search) => c.update(entry.id, search),
                    launch: c.launch,
                  }}
                >
                  {entry.id === 'calendar' && (
                    <>
                      <Activity mode={entry.expanded ? 'hidden' : 'visible'}>
                        <CampusHud
                          collapsed={false}
                          onToggle={() => {}}
                          calendarOnly
                          launch={(href) => {
                            if (href === '/calendar') c.toggleSize();
                            else c.launch(href);
                          }}
                          focus={focus}
                        />
                      </Activity>
                      <Activity mode={entry.expanded ? 'visible' : 'hidden'}>
                        <Calendar />
                      </Activity>
                    </>
                  )}
                  {entry.id === 'registration' && <Plans />}
                  {entry.id === 'services' && <Services />}
                  {entry.id === 'academic' && <Academic />}
                  {entry.id === 'courses' && (
                    <>
                      <Activity mode={detail ? 'hidden' : 'visible'}>
                        <Catalog />
                      </Activity>
                      {detail && <Course code={decodeURIComponent(detail)} />}
                    </>
                  )}
                  {entry.id === 'goals' && (
                    <>
                      <Activity mode={detail ? 'hidden' : 'visible'}>
                        <Goals />
                      </Activity>
                      {detail && <Goal id={decodeURIComponent(detail)} />}
                    </>
                  )}
                  {entry.id === 'resources' && <Resources />}
                  {entry.id === 'study' && <Study />}
                  {entry.id === 'settings' && <Settings />}
                  {entry.id === 'dashboard' && <Dashboard />}
                </GlassLocation.Provider>
              </div>
              {!protectedOffline && (
                <footer className="glass-footer">
                  <span>Bản nháp được giữ khi thu nhỏ.</span>
                  <a
                    href={entry.href + (entry.search ? '?' + entry.search : '')}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={14} />
                    Mở trang riêng
                  </a>
                </footer>
              )}
              {showing && <WinterChromeSnow rails />}
            </section>
          </Activity>
        );
      })}
      <Modal
        open={!!c.confirmation}
        onOpenChange={(open) => {
          if (!open) c.cancelConfirmation();
        }}
        title="Giữ lại công việc của bạn"
        description={c.confirmation?.message ?? ''}
      >
        <div className="form-actions">
          <button className="button secondary" onClick={c.cancelConfirmation}>
            Tiếp tục chỉnh sửa
          </button>
          <button
            className="button primary"
            onClick={() => {
              const action = c.confirmation?.proceed;
              c.setConfirmation(null);
              action?.();
            }}
          >
            Đóng và tiếp tục
          </button>
        </div>
      </Modal>
    </>
  );
}
