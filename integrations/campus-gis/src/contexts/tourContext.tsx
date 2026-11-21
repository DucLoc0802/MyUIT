import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { MarzipanoScene, TourScene } from '@/lib/types/pano';
import { httpClient } from '@/lib/httpClient';
import { validTourScenes } from '@/lib/panorama';

interface PanoContextValue {
  currentSceneId: string;
  currentScene?: TourScene;
  tourScenes: TourScene[];
  isReady: boolean;
  metadataStatus: 'loading' | 'ready' | 'error';
  setScene: (sceneId: string) => void;
  nextScene: () => void;
  prevScene: () => void;
  registerScenes: (scenes: Map<string, MarzipanoScene>) => void;
  clearScenes: () => void;
  getScene: (id: string) => MarzipanoScene | undefined;
}

const PanoContext = createContext<PanoContextValue | null>(null);

export function PanoProvider({ children }: { children: React.ReactNode }) {
  const sceneRefs = useRef<Map<string, MarzipanoScene>>(new Map());

  const [tourScenes, setTourScenes] = useState<TourScene[]>([]);
  const [currentSceneId, setCurrentSceneId] = useState('');
  const [isReady, setIsReady] = useState(false);
  const [metadataStatus, setMetadataStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');

  useEffect(() => {
    const controller = new AbortController();
    httpClient
      .get<unknown>('/tourScenes', {
        signal: controller.signal,
        timeout: 10000,
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!validTourScenes(data))
          throw new Error('Invalid or empty panorama metadata');
        setTourScenes(data);
        setMetadataStatus('ready');
        if (data.length > 0) {
          setCurrentSceneId((prev) => prev || data[0].id);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setMetadataStatus('error');
      });
    return () => controller.abort();
  }, []);

  const sceneById = useMemo(
    () => new Map(tourScenes.map((scene) => [scene.id, scene])),
    [tourScenes],
  );

  const registerScenes = useCallback((scenes: Map<string, MarzipanoScene>) => {
    sceneRefs.current = scenes;
    setIsReady(scenes.size > 0);
  }, []);

  const clearScenes = useCallback(() => {
    sceneRefs.current.clear();
    setIsReady(false);
  }, []);

  const setScene = useCallback((sceneId: string) => {
    const target = sceneRefs.current.get(sceneId);

    if (!target) return;

    target.view.setParameters(target.data.initialViewParameters);
    target.scene.switchTo();

    setCurrentSceneId(sceneId);
  }, []);

  const nextScene = useCallback(() => {
    if (tourScenes.length === 0) return;
    const index = tourScenes.findIndex((s) => s.id === currentSceneId);

    const next = tourScenes[(index + 1) % tourScenes.length];

    setScene(next.id);
  }, [currentSceneId, setScene, tourScenes]);

  const prevScene = useCallback(() => {
    if (tourScenes.length === 0) return;
    const index = tourScenes.findIndex((s) => s.id === currentSceneId);

    const prev =
      tourScenes[(index - 1 + tourScenes.length) % tourScenes.length];

    setScene(prev.id);
  }, [currentSceneId, setScene, tourScenes]);

  const value = {
    currentSceneId,
    currentScene: sceneById.get(currentSceneId),
    tourScenes,
    isReady,
    metadataStatus,
    setScene,
    nextScene,
    prevScene,
    registerScenes,
    clearScenes,
    getScene: (id: string) => sceneRefs.current.get(id),
  };

  return <PanoContext.Provider value={value}>{children}</PanoContext.Provider>;
}

export function usePano() {
  const context = useContext(PanoContext);

  if (!context) {
    throw new Error('usePano must be used inside PanoProvider');
  }

  return context;
}
