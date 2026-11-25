import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchCatalog, type CatalogDataset } from './catalog-source.ts';
import { technologyColors, resolveTechnology } from '../../features/course-catalog/technology-taxonomy.ts';
import catalogDataRaw from '../../static-data/course-catalog.json' with { type: 'json' };

test('Course catalog maintains metadata integrity and verified technology tags', () => {
  const catalog = catalogDataRaw as CatalogDataset;

  assert.equal(catalog.courses.length, 427);

  // 1. IS216 verification
  const is216 = catalog.courses.find((c) => c.code === 'IS216');
  assert.ok(is216, 'IS216 must exist in catalog');
  assert.equal(is216.code, 'IS216');
  assert.equal(is216.name, 'Lập trình Java');
  assert.equal(is216.credits, 4, 'IS216 must retain 4 credits');
  assert.ok(
    is216.description && is216.description.length > 50,
    'IS216 description must be preserved',
  );
  assert.deepEqual(
    is216.technologies,
    [{ id: 'java', name: 'Java' }],
    'IS216 must have verified Java technology tag',
  );

  // 2. Verified tags on representative courses
  const nt118 = catalog.courses.find((c) => c.code === 'NT118');
  assert.ok(nt118);
  assert.deepEqual(
    nt118.technologies?.map((t) => t.id),
    ['android', 'java', 'html', 'css', 'javascript'],
  );

  const ce119 = catalog.courses.find((c) => c.code === 'CE119');
  assert.ok(ce119);
  assert.deepEqual(
    ce119.technologies?.map((t) => t.id),
    ['fpga', 'quartus', 'assembly'],
  );

  const acct5123 = catalog.courses.find((c) => c.code === 'ACCT5123');
  assert.ok(acct5123);
  assert.deepEqual(
    acct5123.technologies?.map((t) => t.id),
    ['sap'],
  );

  const cs116 = catalog.courses.find((c) => c.code === 'CS116');
  assert.ok(cs116);
  assert.deepEqual(
    cs116.technologies?.map((t) => t.id),
    ['python'],
  );

  // 3. Courses without approved tags must remain untagged (no fabricated tags)
  const cs114 = catalog.courses.find((c) => c.code === 'CS114');
  assert.ok(cs114);
  assert.equal(cs114.technologies, undefined);

  // 4. Exact approved counts: 46 courses tagged, 68 relationships
  const taggedCourses = catalog.courses.filter(
    (c) => c.technologies && c.technologies.length > 0,
  );
  assert.equal(
    taggedCourses.length,
    46,
    'Exactly 46 courses must have approved technology tags',
  );

  const totalRelationships = taggedCourses.reduce(
    (sum, c) => sum + (c.technologies?.length ?? 0),
    0,
  );
  assert.equal(
    totalRelationships,
    68,
    'Exactly 68 approved relationships must exist',
  );
});

test('Technology taxonomy resolves canonical colors with light and dark themes', () => {
  const java = resolveTechnology('Java');
  assert.ok(java);
  assert.equal(java.id, 'java');
  assert.equal(java.color, 'java');

  const javaColors = technologyColors('java');
  assert.equal(javaColors.lightBackground, '#A84B14');
  assert.equal(javaColors.lightForeground, '#FFFFFF');
  assert.equal(javaColors.darkBackground, '#B45309');
  assert.equal(javaColors.darkForeground, '#FFFFFF');

  const pythonColors = technologyColors('python');
  assert.equal(pythonColors.lightBackground, '#1D4ED8');
  assert.equal(pythonColors.darkBackground, '#295EDB');

  // Unknown technology gracefully resolves to neutral fallback
  const unknownColors = technologyColors('nonexistent-tech');
  assert.equal(unknownColors.lightBackground, '#334155');
});

test('Catalog search preserves metadata and technology tags in results', () => {
  const catalog = catalogDataRaw as CatalogDataset;
  const searchResults = searchCatalog(catalog, { q: 'IS216' });
  assert.equal(searchResults.items.length, 1);
  assert.equal(searchResults.items[0]?.code, 'IS216');
  assert.equal(searchResults.items[0]?.credits, 4);
  assert.deepEqual(searchResults.items[0]?.technologies, [
    { id: 'java', name: 'Java' },
  ]);
});
