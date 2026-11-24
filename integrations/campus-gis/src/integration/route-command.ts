import { resolveCampusLocation } from '../../../../shared/campus-location.ts';
import { getDirectionPath } from '../lib/services/getDirectionPath.ts';
import type { Room } from '../lib/types/room.ts';
import type { Hotspot } from '../lib/types/hotspot.ts';
import type { AdjacencyGraph } from '../lib/types/adjacencyGraph.ts';
import type { CampusMessage } from '../../../../shared/campus-protocol.ts';

/** Validation and delegation only: the existing native engine owns pathfinding. */
export function resolveRoomRoute(
  from: string,
  to: string,
  rooms: Room[],
  hotspots: Hotspot[],
  graph: AdjacencyGraph,
) {
  const source = resolveCampusLocation(from, rooms)?.room;
  const destination = resolveCampusLocation(to, rooms)?.room;
  type Status = Extract<CampusMessage, { type: 'ROUTE_RESULT' }>['status'];
  let status: Status;
  let path: Hotspot[] = [];
  if (!source || !destination) status = 'unknown-location';
  else if (String(source.id) === String(destination.id))
    status = 'same-location';
  else if (
    ![source, destination].every((r) =>
      r.gates?.some((gate) => hotspots.some((h) => h.id === gate)),
    )
  )
    status = 'missing-gates';
  else {
    path = getDirectionPath(source, destination, hotspots, graph);
    status = path.length ? 'ready' : 'unreachable';
  }
  return { status, path, source, destination };
}
