import { useGisNavigate as useNavigate } from '@/integration/navigation';
import { publicAsset } from '@/lib/apiConfig';
import { cn } from '@/lib/utils';
import {
  CalendarDays,
  Info,
  School,
  Bus,
  Building2,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { embedded, notifyParent } from '@/integration/bridge';
import { useLocation } from 'react-router-dom';
import { EventSheet } from '@/components/main/navbar/event/EventSheet';
import { TransportSheet } from '@/components/main/navbar/transport/TransportSheet';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import WebIntroContent from '@/components/main/navbar/content/WebIntroContent';
import UitIntroContent from '@/components/main/navbar/content/UitIntroContent';
import { useEvent } from '@/contexts/eventContext';
import { Skeleton } from '@/components/ui/skeleton';
import { useDriver } from '@/contexts/driverContext';
import { useWeather } from '@/contexts/weatherContext';
import { useMode } from '@/contexts/modeContext';

function NavbarLogo({
  src,
  alt,
  className,
  skeletonClassName,
}: {
  src: string;
  alt: string;
  className: string;
  skeletonClassName: string;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {!loaded && <Skeleton className={skeletonClassName} />}
      <img
        src={publicAsset(src)}
        alt={alt}
        className={cn(className, !loaded && 'hidden')}
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        ref={(el) => {
          if (el?.complete) setLoaded(true);
        }}
      />
    </>
  );
}

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { usingMode } = useMode();
  const { loading: eventLoading } = useEvent();
  const { loading: weatherLoading } = useWeather();
  const { driver, start } = useDriver();
  const [servicesOpen, setServicesOpen] = useState(false);
  const [utilitiesOpen, setUtilitiesOpen] = useState(false);
  const utilities = useRef<HTMLElement>(null);
  const utilityToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!utilitiesOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (
        !driver.isActive() &&
        event.target instanceof Node &&
        !utilities.current?.contains(event.target)
      )
        setUtilitiesOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || driver.isActive()) return;
      event.stopPropagation();
      setUtilitiesOpen(false);
      utilityToggle.current?.focus();
    };
    document.addEventListener('pointerdown', closeOnOutside, true);
    document.addEventListener('keydown', closeOnEscape, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside, true);
      document.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [driver, utilitiesOpen]);
  const hasMyUITParent = embedded && window.parent !== window;
  useEffect(() => {
    if (!hasMyUITParent) return;
    const sync = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === 'boolean')
        setServicesOpen(event.detail);
    };
    window.addEventListener('gis:campus-services', sync);
    return () => window.removeEventListener('gis:campus-services', sync);
  }, [hasMyUITParent]);

  const isImapOpen = location.pathname === '/imap';
  const isUitOpen = location.pathname === '/uit';
  const isScheduleOpen = location.pathname === '/schedule';
  const isTransportOpen = location.pathname === '/transport';

  const handleToggleRoute = (path: string, isOpen: boolean) => {
    if (isOpen) {
      navigate('/', { replace: true });
    } else {
      navigate(path);
    }
  };

  const navItems = (
    <>
      {/* Container Logo: Giữ tỉ lệ hợp lý giữa mobile và desktop */}
      <div className="gis-nav-logos hidden sm:flex md:flex-col items-center gap-2 justify-center mb-1 md:mb-2 ml-5 md:ml-0">
        <NavbarLogo
          src="uit-logo.png"
          alt="UIT 20th"
          className="h-5 md:w-12 md:h-auto object-contain"
          skeletonClassName="h-5 w-10 md:w-12 md:h-12 rounded-lg"
        />
        <NavbarLogo
          src="/logo.png"
          alt="UIT iMAP"
          className="h-5 md:w-12 md:h-auto object-contain"
          skeletonClassName="h-5 w-10 md:w-12 md:h-12 rounded-lg"
        />
      </div>

      {/* Các Action Buttons */}
      <div
        id="gis-utility-actions"
        className="gis-utility-actions flex flex-row md:flex-col items-center justify-center gap-1 md:gap-3"
        onClick={(event) => {
          if (
            !driver.isActive() &&
            event.target instanceof Element &&
            event.target.closest('button:not(:disabled)')
          ) {
            setUtilitiesOpen(false);
            if (utilitiesOpen) utilityToggle.current?.focus();
          }
        }}
      >
        {/* Mở hướng dẫn */}
        <div
          id="driver-trigger"
          className="w-14 h-14 md:w-16 md:h-16 aspect-square shrink-0"
        >
          {weatherLoading ? (
            <Skeleton className="w-full h-full rounded-xl" />
          ) : (
            <Button
              variant="ghost"
              onClick={start}
              className={cn(
                'w-full h-full flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors',
              )}
              disabled={usingMode === 'direction'}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-5 md:size-6 text-foreground mb-0.5"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <path d="M12 17h.01" />
              </svg>
              <span className="text-[10px] font-medium leading-none">
                Hướng dẫn
              </span>
            </Button>
          )}
        </div>

        {/* Giới thiệu iMap */}
        <Button
          id="imap-button"
          aria-current={isImapOpen ? 'page' : undefined}
          variant="ghost"
          onClick={() => handleToggleRoute('/imap', isImapOpen)}
          className={cn(
            'w-14 h-14 md:w-16 md:h-16 aspect-square shrink-0 flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors',
            isImapOpen && 'bg-primary/10 text-primary',
          )}
          disabled={usingMode === 'direction'}
        >
          <Info
            className={cn(
              'size-5 md:size-6 mb-0.5',
              isImapOpen ? 'text-primary' : 'text-foreground',
            )}
          />
          <span className="text-[10px] font-medium leading-none">Về iMap</span>
        </Button>

        {/* Giới thiệu UIT */}
        <Button
          id="uit-button"
          aria-current={isUitOpen ? 'page' : undefined}
          variant="ghost"
          onClick={() => handleToggleRoute('/uit', isUitOpen)}
          className={cn(
            'w-14 h-14 md:w-16 md:h-16 aspect-square shrink-0 flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors',
            isUitOpen && 'bg-primary/10 text-primary',
          )}
          disabled={usingMode === 'direction'}
        >
          <School
            className={cn(
              'size-5 md:size-6 mb-0.5',
              isUitOpen ? 'text-primary' : 'text-foreground',
            )}
          />
          <span className="text-[10px] font-medium leading-none">Về UIT</span>
        </Button>

        {/* Lịch Sự Kiện */}
        <div
          id="schedule-button"
          className="w-14 h-14 md:w-16 md:h-16 aspect-square shrink-0"
        >
          {eventLoading ? (
            <Skeleton className="w-full h-full rounded-xl" />
          ) : (
            <Button
              onClick={() => handleToggleRoute('/schedule', isScheduleOpen)}
              aria-current={isScheduleOpen ? 'page' : undefined}
              variant="ghost"
              className={cn(
                'w-full h-full flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all',
                isScheduleOpen && 'bg-primary/10 text-primary',
              )}
              disabled={usingMode === 'direction'}
            >
              <CalendarDays
                className={cn(
                  'size-5 md:size-6 mb-0.5',
                  isScheduleOpen ? 'text-primary' : 'text-foreground',
                )}
              />
              <span className="text-[10px] font-medium leading-none">
                Lịch phòng
              </span>
            </Button>
          )}
        </div>

        {/* Tuyến Xe / Di Chuyển */}
        <Button
          id="transport-button"
          aria-current={isTransportOpen ? 'page' : undefined}
          onClick={() => handleToggleRoute('/transport', isTransportOpen)}
          variant="ghost"
          className={cn(
            'w-14 h-14 md:w-16 md:h-16 aspect-square shrink-0 flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all',
            isTransportOpen && 'bg-primary/10 text-primary',
          )}
          disabled={usingMode === 'direction'}
        >
          <Bus
            className={cn(
              'size-5 md:size-6 mb-0.5',
              isTransportOpen ? 'text-primary' : 'text-foreground',
            )}
          />
          <span className="text-[10px] font-medium leading-none">Tuyến xe</span>
        </Button>
        {hasMyUITParent && (
          <Button
            id="student-services-button"
            variant="ghost"
            aria-label="Dịch vụ sinh viên"
            aria-pressed={servicesOpen}
            onClick={() =>
              notifyParent({ version: 1, type: 'OPEN_CAMPUS_SERVICES' })
            }
            className={cn(
              'w-14 h-14 md:w-16 md:h-16 shrink-0 flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors',
              servicesOpen && 'bg-primary/10 text-primary',
            )}
          >
            <Building2 className="size-5 md:size-6 mb-0.5" aria-hidden="true" />
            <span className="font-medium leading-tight text-center whitespace-nowrap">
              Dịch vụ
              <br />
              sinh viên
            </span>
          </Button>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Navigation Bar: Responsive (Mobile Bottom Bar / Desktop Sidebar) */}
      <nav
        ref={utilities}
        aria-label="Tiện ích campus"
        data-expanded={utilitiesOpen}
        className="gis-navbar fixed z-40 bg-card text-card-foreground flex items-center bottom-0 left-0 right-0 h-16 flex-row justify-around px-2 border-t border-border shadow-[0_-2px_10px_rgba(0,0,0,0.05)] md:top-0 md:bottom-auto md:left-auto md:right-0 md:h-full md:w-20 md:flex-col md:justify-start md:py-8 md:px-0 md:gap-6 md:border-l md:border-t-0 md:shadow-sm"
      >
        {hasMyUITParent && (
          <button
            ref={utilityToggle}
            type="button"
            className="gis-utility-toggle"
            aria-expanded={utilitiesOpen}
            aria-controls="gis-utility-actions"
            onClick={() => setUtilitiesOpen((open) => !open)}
          >
            <Layers size={17} aria-hidden="true" />
            <span>Tiện ích campus</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        )}
        {navItems}
      </nav>

      {/* Dialogs / Sheets dựa trên route */}
      <Dialog
        open={isImapOpen}
        onOpenChange={(open) => {
          if (!open && location.pathname === '/imap') {
            navigate('/', { replace: true });
          }
        }}
      >
        <WebIntroContent />
      </Dialog>

      <Dialog
        open={isUitOpen}
        onOpenChange={(open) => {
          if (!open && location.pathname === '/uit') {
            navigate('/', { replace: true });
          }
        }}
      >
        <UitIntroContent />
      </Dialog>

      {!eventLoading && (
        <EventSheet
          open={isScheduleOpen}
          onOpenChange={(open) => {
            if (!open && location.pathname === '/schedule') {
              navigate('/', { replace: true });
            }
          }}
        />
      )}

      {!eventLoading && (
        <TransportSheet
          open={isTransportOpen}
          onOpenChange={(open) => {
            if (!open && location.pathname === '/transport') {
              navigate('/', { replace: true });
            }
          }}
        />
      )}
    </>
  );
}
