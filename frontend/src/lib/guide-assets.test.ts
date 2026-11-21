import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { guides } from '../components/ui/guides/guide-data.ts';

test('all fourteen guide images ship in numerical order at exact case-sensitive paths as full-HD PNGs', () => {
  const sets = [
    ['registration', 'DKHP', 5],
    ['academic', 'DuDoan', 5],
    ['goals', 'MucTieu', 4],
  ] as const;
  for (const [id, prefix, count] of sets) {
    const directory = new URL(`../../public/guides/${id}/`, import.meta.url);
    const filenames = readdirSync(directory);
    assert.equal(guides[id].steps.length, count);
    for (let i = 0; i < count; i++) {
      const filename = `${prefix}-guide-${i + 1}.png`;
      assert.ok(filenames.includes(filename), `Exact filename: ${filename}`);
      const step = guides[id].steps[i]!;
      assert.equal(step.imageSrc, `/guides/${id}/${filename}`);
      assert.ok(step.imageAlt.length > 20);
      const bytes = readFileSync(new URL(filename, directory));
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      assert.equal(bytes.readUInt32BE(16), 1920);
      assert.equal(bytes.readUInt32BE(20), 1080);
    }
  }
});
