import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveRoomRoute } from '../../../../integrations/campus-gis/src/integration/route-command.ts';
import {
  isCampusMessage,
  campusRouteHref,
} from '../../../../shared/campus-protocol.ts';
import sourceRooms from '../../../../assets/campus/rooms.json' with { type: 'json' };
import spots from '../../../../assets/campus/hotspots.json' with { type: 'json' };
import edges from '../../../../assets/campus/hotspot-edges.json' with { type: 'json' };
import type { Room } from '../../../../integrations/campus-gis/src/lib/types/room.ts';
import type { Hotspot } from '../../../../integrations/campus-gis/src/lib/types/hotspot.ts';
const rooms = sourceRooms as unknown as Room[],
  hotspots = spots as unknown as Hotspot[];
const graph = new Map<string, { id: string; weight: number }[]>();
for (const edge of edges) {
  graph.set(edge.first, [
    ...(graph.get(edge.first) ?? []),
    { id: edge.second, weight: 1 },
  ]);
  graph.set(edge.second, [
    ...(graph.get(edge.second) ?? []),
    { id: edge.first, weight: 1 },
  ]);
}
test('route bridge delegates to native graph and rejects unknown, missing-gate, same-room and disconnected segments', () => {
  assert.equal(
    resolveRoomRoute('A101', 'A103', rooms, hotspots, graph).status,
    'ready',
  );
  assert.equal(
    resolveRoomRoute('A101', 'A101', rooms, hotspots, graph).status,
    'same-location',
  );
  assert.equal(
    resolveRoomRoute('UNKNOWN', 'A101', rooms, hotspots, graph).status,
    'unknown-location',
  );
  assert.equal(
    resolveRoomRoute(
      'A101',
      'A103',
      rooms.map((r) => (r.name === 'A103' ? { ...r, gates: [] } : r)),
      hotspots,
      graph,
    ).status,
    'missing-gates',
  );
  const disconnected = resolveRoomRoute(
    'A101',
    'A103',
    rooms,
    hotspots,
    new Map(),
  );
  assert.equal(disconnected.status, 'unreachable');
  assert.deepEqual(disconnected.path, []);
  const path = resolveRoomRoute('A101', 'A103', rooms, hotspots, graph).path;
  for (let i = 1; i < path.length; i++)
    assert.ok(graph.get(path[i - 1]!.id)?.some((e) => e.id === path[i]!.id));
});
test('new route protocol is bounded, versioned and leaves existing focus messages valid', () => {
  assert.equal(
    isCampusMessage({
      version: 1,
      type: 'SHOW_ROUTE',
      requestId: 'one',
      fromRoom: 'A101',
      toRoom: 'A103',
    }),
    true,
  );
  assert.equal(
    isCampusMessage({
      version: 1,
      type: 'ROUTE_RESULT',
      requestId: 'one',
      status: 'ready',
    }),
    true,
  );
  for (const value of [
    { version: 2, type: 'SHOW_ROUTE' },
    {
      version: 1,
      type: 'SHOW_ROUTE',
      requestId: 'one',
      fromRoom: '',
      toRoom: 'A103',
    },
    {
      version: 1,
      type: 'ROUTE_RESULT',
      requestId: 'one',
      status: 'fake-route',
    },
  ])
    assert.equal(isCampusMessage(value), false);
  assert.equal(
    isCampusMessage({
      version: 1,
      type: 'FOCUS_LOCATION',
      requestId: 'old',
      roomCode: 'B4.10',
    }),
    true,
  );
  assert.equal(
    campusRouteHref(' A101 ', 'A103'),
    '/campus-map?room=A103&from=A101',
  );
});
