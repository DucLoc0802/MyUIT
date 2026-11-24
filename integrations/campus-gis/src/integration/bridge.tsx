import { useGisNavigate as useNavigate } from '@/integration/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useRooms } from '@/contexts/roomContext';
import { useHotspots } from '@/contexts/hotspotsContext';
import { useScreenMode } from '@/contexts/screenModeContext';
import { useMode } from '@/contexts/modeContext';
import { resolveRoomRoute } from './route-command';
import { resolveCampusLocation } from '../../../../shared/campus-location';
import {
  isCampusMessage,
  type CampusMessage,
} from '../../../../shared/campus-protocol';

export const embedded =
  new URLSearchParams(location.search).get('embedded') === '1' ||
  window.parent !== window;
document.documentElement.dataset.embedded = String(embedded);
export function notifyParent(message: CampusMessage) {
  if (embedded) window.parent.postMessage(message, location.origin);
}
export default function CampusBridge() {
  const {
    rooms,
    loading: roomsLoading,
    error: roomsError,
    setSourceRoom,
    setDestRoom,
  } = useRooms();
  const {
    hotspots,
    loading: spotsLoading,
    error: spotsError,
    setSelectedHotspot,
    adjacencyGraph,
    setDirectionPath,
  } = useHotspots();
  const { setUsingMode } = useMode();
  const { setScreenMode } = useScreenMode();
  const route = useLocation();
  const navigate = useNavigate();
  const [modelReady, setModelReady] = useState(false);
  const pending = useRef<Extract<
    CampusMessage,
    { type: 'FOCUS_LOCATION' | 'SHOW_ROUTE' }
  > | null>(null);
  const initialized =
    !roomsLoading &&
    !spotsLoading &&
    rooms.length > 0 &&
    hotspots.length > 0 &&
    modelReady;
  const latest = useRef({
    pathname: route.pathname,
    rooms,
    initialized,
    navigate,
    setScreenMode,
    setSelectedHotspot,
    hotspots,
    adjacencyGraph,
    setDirectionPath,
    setSourceRoom,
    setDestRoom,
    setUsingMode,
  });
  latest.current = {
    pathname: route.pathname,
    rooms,
    initialized,
    navigate,
    setScreenMode,
    setSelectedHotspot,
    hotspots,
    adjacencyGraph,
    setDirectionPath,
    setSourceRoom,
    setDestRoom,
    setUsingMode,
  };
  const skipRoute = useRef('');
  const previousRoute = useRef(route.pathname);
  useEffect(() => {
    const model = document.querySelector('model-viewer') as
      (HTMLElement & { loaded?: boolean }) | null;
    if (model?.loaded) setModelReady(true);
    const loaded = () => setModelReady(true);
    const modelFailed = () => notifyParent({ version: 1, type: 'GIS_RESOURCE_ERROR' });
    window.addEventListener('gis:model-ready', loaded);
    window.addEventListener('gis:model-error', modelFailed);
    const focus = (
      command: Extract<
        CampusMessage,
        { type: 'FOCUS_LOCATION' | 'SHOW_ROUTE' }
      >,
    ) => {
      if (!latest.current.initialized) {
        pending.current = command;
        return;
      }
      if (command.type === 'SHOW_ROUTE') {
        const current = latest.current;
        const result = resolveRoomRoute(
          command.fromRoom,
          command.toRoom,
          current.rooms,
          current.hotspots,
          current.adjacencyGraph,
        );
        current.setDirectionPath(result.path);
        if (result.status === 'ready') {
          current.setSourceRoom(result.source!);
          current.setDestRoom(result.destination!);
          current.setUsingMode('direction');
          skipRoute.current = '/';
          current.navigate('/');
        } else {
          current.setUsingMode('default');
          current.setSourceRoom(null);
          current.setDestRoom(null);
        }
        notifyParent({
          version: 1,
          type: 'ROUTE_RESULT',
          requestId: command.requestId,
          status: result.status,
        });
        return;
      }
      latest.current.setUsingMode('default');
      latest.current.setDirectionPath([]);
      const resolved = resolveCampusLocation(
        command.roomCode,
        latest.current.rooms,
      );
      if (!resolved) {
        latest.current.setSelectedHotspot(null);
        skipRoute.current = '/';
        latest.current.navigate('/');
        notifyParent({
          version: 1,
          type: 'GIS_ERROR',
          requestId: command.requestId,
          message: `Chưa tìm thấy phòng “${command.roomCode}” trong dữ liệu bản đồ. Mã yêu cầu được giữ nguyên.`,
        });
        return;
      }
      skipRoute.current = resolved.path;
      latest.current.navigate(skipRoute.current);
    };
    const message = (event: MessageEvent) => {
      if (
        event.origin !== location.origin ||
        event.source !== window.parent ||
        !isCampusMessage(event.data)
      )
        return;
      if (
        event.data.type === 'FOCUS_LOCATION' ||
        event.data.type === 'SHOW_ROUTE'
      )
        focus(event.data);
      if (event.data.type === 'SET_THEME')
        latest.current.setScreenMode(event.data.theme);
      if (event.data.type === 'SET_REDUCED_MOTION')
        document.documentElement.dataset.reducedMotion = String(event.data.reduced);
      if (event.data.type === 'CAMPUS_SERVICES_STATE')
        window.dispatchEvent(new CustomEvent('gis:campus-services', {
          detail: event.data.open,
        }));
      if (event.data.type === 'RESTORE_VIEW') {
        const value = event.data;
        latest.current.setDirectionPath([]);
        latest.current.setUsingMode('default');
        if (value.path === '/') latest.current.setSelectedHotspot(null);
        // Navigating to the current route produces no route effect. Do not leave
        // a stale suppression that could swallow the next user-initiated close.
        skipRoute.current =
          latest.current.pathname === value.path ? '' : value.path;
        latest.current.navigate(value.path);
        const viewer = document.querySelector('model-viewer');
        if (viewer)
          requestAnimationFrame(() => {
            if (value.orbit) viewer.setAttribute('camera-orbit', value.orbit);
            if (value.target)
              viewer.setAttribute('camera-target', value.target);
            if (value.fov) viewer.setAttribute('field-of-view', value.fov);
          });
      }
    };
    window.addEventListener('message', message);
    const flush = () => {
      if (pending.current) {
        const value = pending.current;
        pending.current = null;
        focus(value);
      }
    };
    window.addEventListener('gis:data-ready', flush);
    return () => {
      window.removeEventListener('message', message);
      window.removeEventListener('gis:model-ready', loaded);
      window.removeEventListener('gis:model-error', modelFailed);
      window.removeEventListener('gis:data-ready', flush);
    };
  }, []);
  useEffect(() => {
    if (initialized) {
      window.dispatchEvent(new Event('gis:data-ready'));
      if (modelReady) notifyParent({ version: 1, type: 'GIS_READY' });
    }
  }, [initialized, modelReady]);
  useEffect(() => {
    if (roomsError || spotsError)
      notifyParent({
        version: 1,
        type: 'GIS_RESOURCE_ERROR',
      });
  }, [roomsError, spotsError]);
  useEffect(() => {
    if (previousRoute.current === route.pathname) return;
    previousRoute.current = route.pathname;
    if (skipRoute.current === route.pathname) {
      skipRoute.current = '';
      return;
    }
    const match = route.pathname.match(/^\/hotspot\/([^/]+)(?:\/([^/]+))?$/);
    const room = match?.[2]
      ? rooms.find((r) => String(r.id) === decodeURIComponent(match[2]))
      : null;
    notifyParent({
      version: 1,
      type: 'LOCATION_CHANGED',
      locationId: room ? `room:${room.id}` : match?.[1] || 'campus',
      roomCode: room?.name,
      path: route.pathname,
    });
  }, [route.pathname, rooms]);
  return null;
}
