import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ingestCatalog } from '../src/course-catalog/ingest-catalog';
import { catalogFixture } from './catalog.fixture';
test('curated CSV/JSON prepares a validated merged file without overwriting base or output', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'myuit-ingest-'));
  try {
    const base = join(dir, 'base.json'),
      input = join(dir, 'new.csv'),
      output = join(dir, 'merged.json');
    const fixture = catalogFixture();
    writeFileSync(base, JSON.stringify(fixture));
    const original = readFileSync(base, 'utf8');
    writeFileSync(
      input,
      'code,name,description,credits,programId,knowledgeGroup,requirementType,recommendedSemester,electiveGroup,sourceReference\nNEW100,"Synthetic, course",,4,test-a,,elective,3,,Synthetic test source\n',
    );
    const merged = await ingestCatalog(input, base, output);
    assert.equal(merged.courses.length, fixture.courses.length + 1);
    assert.equal(merged.courses.at(-1)!.name, 'Synthetic, course');
    assert.equal(
      merged.courses.at(-1)!.classifications[0]!.recommendedSemester,
      3,
    );
    assert.equal(readFileSync(base, 'utf8'), original);
    await assert.rejects(ingestCatalog(input, base, output), /EEXIST/);
    const repeated = await ingestCatalog(
      input,
      output,
      join(dir, 'duplicate.json'),
    );
    assert.equal(repeated.courses.length, merged.courses.length);
    assert.deepEqual(repeated.courses, merged.courses);
    writeFileSync(input, 'incorrect,headers\n');
    await assert.rejects(
      ingestCatalog(input, base, join(dir, 'bad.json')),
      /header/,
    );
    const json = join(dir, 'incoming.json');
    writeFileSync(
      json,
      JSON.stringify({
        version: 1,
        programs: fixture.programs,
        courses: [{ ...fixture.courses[1], code: 'NEW200' }],
      }),
    );
    const jsonResult = await ingestCatalog(
      json,
      base,
      join(dir, 'json-merged.json'),
    );
    assert.equal(jsonResult.courses.at(-1)!.code, 'NEW200');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
