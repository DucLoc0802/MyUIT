import type { AdjacencyGraph } from '../types/adjacencyGraph.ts';
import type { Hotspot } from '../types/hotspot.ts';
import type { Room } from '../types/room.ts';

import { getDirectionPath } from './getDirectionPath.ts';
import { toast } from 'sonner';

/** Preserve native notifications; one pure engine computes every path. */
export function getDirection(
  start: Room | Hotspot | null | undefined,
  end: Room | Hotspot | null | undefined,
  hotspots: Hotspot[],
  adjacencyGraph: AdjacencyGraph,
): Hotspot[] {
  if (!start?.gates?.length || !end?.gates?.length) {
    toast.error('Không thể tìm đường do chưa có thông tin cổng!');
    return [];
  }
  const path = getDirectionPath(start, end, hotspots, adjacencyGraph);
  if (!path.length) toast.error('Không thể tìm đường!');
  return path;
}
