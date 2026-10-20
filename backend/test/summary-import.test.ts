import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  mergeSummaries,
  parseSummaries,
} from '../src/course-catalog/summary-import';
import { mergeCatalog } from '../src/course-catalog/catalog-merge';
import {
  parseCatalog,
  searchCatalog,
} from '../src/course-catalog/catalog.rules';
import { catalogFixture } from './catalog.fixture';

const source = readFileSync(
  resolve(__dirname, '../../data/sources/course-summaries-2026-10-20.txt'),
  'utf8',
);
test('owner UTF-8 source parses all 401 sequential distinct records, preserving full multiline/English summaries', () => {
  const records = parseSummaries(source);
  assert.equal(records.length, 401);
  assert.equal(new Set(records.map((r) => r.code)).size, 401);
  assert.equal(records[0]!.code, 'ACCT3603');
  assert.equal(records.at(-1)!.code, 'STAT4033');
  for (const record of records) {
    assert.ok(source.includes(record.name));
    assert.ok(source.replace(/\r\n?/g, '\n').includes(record.description));
    assert.ok(!record.description.includes('\ufffd'));
  }
  assert.match(records.find((r) => r.code === 'CE103')!.description, /▪.*\n▪/);
  assert.ok(records.some((r) => /The |This course/.test(r.description)));
});
test('summary parsing rejects missing/duplicate/malformed rows and preserves numbered topics', () => {
  const input =
    '1\n\nABC101\n\nSynthetic\n\n1\nTopic one\n2\nTopic two\n\n2\n\nABC102\n\nSecond\n\nEnglish summary.';
  assert.equal(
    parseSummaries(input, 2)[0]!.description,
    '1\nTopic one\n2\nTopic two',
  );
  assert.throws(() => parseSummaries(input), /Expected 401/);
  assert.throws(
    () => parseSummaries(input.replace('ABC102', 'ABC101'), 2),
    /duplicates.*ABC101/,
  );
  assert.throws(
    () => parseSummaries(input.replace('English summary.', ''), 2),
    /missing name or summary/,
  );
  assert.throws(
    () => parseSummaries(input.replace('ABC102', 'invalid-code'), 2),
    /Expected 2/,
  );
});
test('repeat summaries preserve verified metadata, relationships, identity and curated text with explicit conflicts', () => {
  const base = catalogFixture();
  const before = structuredClone(base);
  const text =
    '1\nTEST100\nChanged name\nIncoming description\n2\nTEST101\nSecond name\nNew summary';
  const first = mergeSummaries(base, text, 'Synthetic source', 2);
  assert.equal(first.report.updated, 1);
  assert.equal(first.report.unchanged, 1);
  assert.equal(
    first.report.conflicts.filter((c) => c.field === 'description').length,
    1,
  );
  assert.equal(
    first.dataset.courses[0]!.description,
    base.courses[0]!.description,
  );
  assert.equal(first.dataset.courses[0]!.credits, base.courses[0]!.credits);
  assert.deepEqual(
    first.dataset.courses[0]!.classifications,
    base.courses[0]!.classifications,
  );
  assert.deepEqual(
    first.dataset.courses[0]!.requirements,
    base.courses[0]!.requirements,
  );
  assert.deepEqual(base, before);
  const repeat = mergeSummaries(first.dataset, text, 'Synthetic source', 2);
  assert.equal(repeat.report.inserted + repeat.report.updated, 0);
  assert.deepEqual(repeat.dataset, first.dataset);
});
test('later curriculum imports enrich shared identity without replacing summary or known context values', () => {
  const base = catalogFixture();
  const incoming = structuredClone(base);
  incoming.courses = [incoming.courses[0]!];
  incoming.courses[0]!.description = null;
  incoming.courses[0]!.classifications[0]!.credits = 5;
  const merged = mergeCatalog(base, incoming);
  const reordered = structuredClone(incoming);
  reordered.programs = reordered.programs.map(
    (p) => Object.fromEntries(Object.entries(p).reverse()) as typeof p,
  );
  assert.deepEqual(mergeCatalog(base, reordered), merged);
  assert.equal(merged.dataset.courses.length, base.courses.length);
  assert.equal(
    merged.dataset.courses[0]!.description,
    base.courses[0]!.description,
  );
  const changed = structuredClone(incoming);
  changed.courses[0]!.classifications[0]!.credits = 8;
  const conflict = mergeCatalog(merged.dataset, changed);
  assert.ok(conflict.conflicts.some((c) => c.field === 'test-a.credits'));
  assert.equal(conflict.dataset.courses[0]!.classifications[0]!.credits, 5);
});
test('shipped catalog keeps all source summaries searchable independent of verified membership and dynamic pagination', () => {
  const data = parseCatalog(
    JSON.parse(
      readFileSync(
        resolve(__dirname, '../../data/course-catalog.json'),
        'utf8',
      ),
    ),
  );
  const records = parseSummaries(source);
  for (const record of records)
    assert.equal(
      data.courses.find((c) => c.code === record.code)!.description,
      record.description,
    );
  assert.equal(searchCatalog(data, {}).total, data.courses.length);
  assert.equal(searchCatalog(data, { q: 'cs114' }).items[0]!.code, 'CS114');
  assert.ok(searchCatalog(data, { q: 'may hoc' }).total > 0);
  assert.ok(searchCatalog(data, { q: 'xu ly ngon ngu' }).total > 0);
  assert.equal(searchCatalog(data, { pageSize: 12 }).items.length, 12);
  assert.ok(
    searchCatalog(data, { programId: data.programs[0]!.id }).total <
      data.courses.length,
  );
});
