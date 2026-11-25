import { useGisNavigate as useNavigate } from '@/integration/navigation';
import { useCallback, useMemo, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { ModeProvider } from '@/contexts/modeContext';
import { HotspotsProvider, useHotspots } from '@/contexts/hotspotsContext';
import {
  RoomsProvider,
  useRooms,
  useSyncRoomsWithEvents,
} from '@/contexts/roomContext';

import LoadingScreen from '@/components/main/LoadingScreen';
import HomePage from '@/pages/HomePage';
import { EventProvider, useEvent } from '@/contexts/eventContext';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { WindowProvider } from '@/contexts/windowContext';
import { WeatherProvider, useWeather } from '@/contexts/weatherContext';
import { PanoProvider } from '@/contexts/tourContext';
import { ScreenModeProvider } from '@/contexts/screenModeContext';
const TourViewer = lazy(() => import('@/components/main/TourViewer'));
import { DriverProvider } from '@/contexts/driverContext';

import CampusBridge from '@/integration/bridge';
function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const { loading: hotspotsLoading, error: hotspotsError } = useHotspots();
  const { loading: roomsLoading, error: roomsError } = useRooms();
  const { loading: eventLoading, getTodayEventsByRoomName } = useEvent();
  const { loading: weatherLoading } = useWeather();

  useSyncRoomsWithEvents(getTodayEventsByRoomName, eventLoading);

  const sceneId = useMemo(() => {
    const match = location.pathname.match(/^\/scene\/([^/]+)$/);
    if (!match?.[1]) return undefined;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }, [location.pathname]);

  const previousPath =
    typeof location.state === 'object' &&
    location.state &&
    'from' in location.state &&
    typeof location.state.from === 'string'
      ? location.state.from
      : '/';

  const handleSceneChange = useCallback(
    (nextSceneId: string) => {
      navigate(`/scene/${nextSceneId}`, {
        state: {
          from: previousPath.startsWith('/scene/') ? '/' : previousPath,
        },
      });
    },
    [navigate, previousPath],
  );

  const handleExitTour = useCallback(() => {
    navigate(previousPath.startsWith('/scene/') ? '/' : previousPath, {
      replace: true,
    });
  }, [navigate, previousPath]);

  const isTourRoute = Boolean(sceneId);
  const isLoading = hotspotsLoading || roomsLoading;
  const hasError = hotspotsError || roomsError;

  return (
    <DriverProvider isLoading={isLoading}>
      <ModeProvider>
        <CampusBridge />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/hotspot/:id" element={<HomePage />} />
          <Route path="/hotspot/:id/:roomId" element={<HomePage />} />
          <Route path="/uit" element={<HomePage />} />
          <Route path="/imap" element={<HomePage />} />
          <Route path="/transport" element={<HomePage />} />
          <Route path="/schedule" element={<HomePage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
        {sceneId && (
          <Suspense fallback={<LoadingScreen message="Đang mở panorama…" />}>
            <TourViewer
              sceneId={sceneId}
              isOpen={isTourRoute && !isLoading && !hasError}
              onExit={handleExitTour}
              onSceneChange={handleSceneChange}
            />
          </Suspense>
        )}
        {isLoading && <LoadingScreen />}
        {hasError && (
          <LoadingScreen message={`Loi: ${hotspotsError} ${roomsError}`} />
        )}
        <Toaster position="top-center" richColors />
      </ModeProvider>
    </DriverProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <ScreenModeProvider>
        <WindowProvider>
          <TooltipProvider delayDuration={100}>
            <HotspotsProvider>
              <RoomsProvider>
                <WeatherProvider>
                  <EventProvider>
                    <PanoProvider>
                      <AppRoutes />
                    </PanoProvider>
                  </EventProvider>
                </WeatherProvider>
              </RoomsProvider>
            </HotspotsProvider>
          </TooltipProvider>
        </WindowProvider>
      </ScreenModeProvider>
    </BrowserRouter>
  );
}
