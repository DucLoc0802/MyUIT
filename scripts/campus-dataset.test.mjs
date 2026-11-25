import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  cpSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { coreFiles, validateCampusDataset } from './campus-dataset.mjs';

test('packaged dataset is self-contained and retains the real B4.10 mapping', () => {
  const files = validateCampusDataset(resolve('assets/campus'));
  assert.equal(files.size, 7);
  const room = JSON.parse(files.get('rooms.json')).find(
    (room) => room.name === 'B4.10',
  );
  assert.deepEqual([room.id, room.belongsTo, room.floor], [138, 'B', 4]);
});

test('fail-fast validation rejects missing data, broken graph relationships and truncated GLB', () => {
  // Evidence remains in the ignored task directory; original assets never change.
  mkdirSync(resolve('.tools/campus-phase25'), { recursive: true });
  const directory = mkdtempSync(
    resolve('.tools/campus-phase25/dataset-validation-'),
  );
  for (const name of coreFiles)
    cpSync(resolve('assets/campus', name), join(directory, name));
  const originalEdges = readFileSync(join(directory, 'hotspot-edges.json'));
  writeFileSync(
    join(directory, 'hotspot-edges.json'),
    JSON.stringify([{ first: 'unknown', second: 'B' }]),
  );
  assert.throws(() => validateCampusDataset(directory), /Unknown hotspot edge/);
  writeFileSync(join(directory, 'hotspot-edges.json'), originalEdges);
  const glb = readFileSync(join(directory, 'map.glb'));
  writeFileSync(join(directory, 'map.glb'), glb.subarray(0, glb.length - 4));
  assert.throws(() => validateCampusDataset(directory), /GLB/);
  writeFileSync(join(directory, 'map.glb'), glb);
  writeFileSync(join(directory, 'transport.json'), '{}');
  assert.throws(() => validateCampusDataset(directory), /non-empty array/);
  unlinkSync(join(directory, 'rooms.json'));
  assert.throws(
    () => validateCampusDataset(directory),
    /Cannot read GIS source/,
  );
});
