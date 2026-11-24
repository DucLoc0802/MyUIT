import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const coreFiles = [
  'rooms.json',
  'hotspots.json',
  'hotspot-edges.json',
  'tourScenes.json',
  'tourspots.json',
  'transport.json',
  'map.glb',
];

export function validateCampusDataset(directory) {
  const buffers = new Map();
  const datasets = {};
  for (const name of coreFiles) {
    let bytes;
    try {
      bytes = readFileSync(join(directory, name));
    } catch (error) {
      throw new Error(
        `Cannot read GIS source ${join(directory, name)}: ${error.message}`,
      );
    }
    buffers.set(name, bytes);
    if (name.endsWith('.json')) {
      try {
        datasets[name] = JSON.parse(bytes.toString('utf8'));
      } catch {
        throw new Error(`Invalid GIS JSON: ${join(directory, name)}`);
      }
      if (!Array.isArray(datasets[name]) || !datasets[name].length)
        throw new Error(`GIS dataset must be a non-empty array: ${name}`);
    }
  }
  const uniqueIds = (name) => {
    const rows = datasets[name];
    const ids = new Set(rows.map((row) => row?.id));
    if (
      ids.size !== rows.length ||
      rows.some((row) => !row || !['number', 'string'].includes(typeof row.id))
    )
      throw new Error(`Missing or duplicate GIS IDs: ${name}`);
    return ids;
  };
  const hotspots = uniqueIds('hotspots.json');
  uniqueIds('rooms.json');
  const scenes = uniqueIds('tourScenes.json');
  for (const room of datasets['rooms.json']) {
    if (
      !hotspots.has(room.belongsTo) ||
      (room.gates !== undefined &&
        (!Array.isArray(room.gates) ||
          room.gates.some((id) => !hotspots.has(id))))
    )
      throw new Error(`Unknown building/gate for GIS room ${room.id}`);
  }
  for (const edge of datasets['hotspot-edges.json'])
    if (!hotspots.has(edge.first) || !hotspots.has(edge.second))
      throw new Error(`Unknown hotspot edge: ${JSON.stringify(edge)}`);
  for (const spot of datasets['tourspots.json'])
    if (!scenes.has(spot.sceneId))
      throw new Error(`Unknown panorama scene: ${spot.sceneId}`);
  const glb = buffers.get('map.glb');
  if (
    glb.length < 20 ||
    glb.toString('ascii', 0, 4) !== 'glTF' ||
    glb.readUInt32LE(4) !== 2 ||
    glb.readUInt32LE(8) !== glb.length
  )
    throw new Error('Invalid GIS GLB header/length: map.glb');
  let offset = 12;
  let document;
  while (offset < glb.length) {
    if (offset + 8 > glb.length) throw new Error('Truncated GIS GLB chunk');
    const size = glb.readUInt32LE(offset);
    const type = glb.readUInt32LE(offset + 4);
    if (size % 4 || offset + 8 + size > glb.length)
      throw new Error('Invalid GIS GLB chunk length');
    if (offset === 12) {
      if (type !== 0x4e4f534a)
        throw new Error('GIS GLB first chunk must be JSON');
      document = JSON.parse(
        glb.toString('utf8', offset + 8, offset + 8 + size).trim(),
      );
    }
    offset += 8 + size;
  }
  if (document?.asset?.version !== '2.0')
    throw new Error('Unsupported GIS GLB asset version');
  for (const asset of [...(document.buffers || []), ...(document.images || [])])
    if (asset.uri && !asset.uri.startsWith('data:'))
      throw new Error(`Unpackaged GLB dependency: ${asset.uri}`);
  return buffers;
}
