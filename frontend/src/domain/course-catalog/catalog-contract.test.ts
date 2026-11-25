import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import data from '../../static-data/course-catalog.json' with { type: 'json' };
import {
  searchCatalog as rawSearch,
  type CatalogDataset as RawDataset,
  type CatalogQuery,
} from './catalog-source.ts';
import {
  searchCatalog as publicSearch,
  type CatalogDataset,
} from './catalog.rules.ts';
const queries: CatalogQuery[] = [
  {},
  {
    q: 'IS216',
  },
  {
    q: 'lap trinh',
  },
  {
    q: 'IS216.R11',
  },
  {
    requirementType: 'required',
  },
  {
    programId: 'uit-is-2024-common',
  },
  {
    programId: 'uit-is-2024-common',
    requirementType: 'elective',
    page: 2,
    pageSize: 7,
  },
  {
    major: 'Hệ thống thông tin',
    pageSize: 100,
  },
];
const digest = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
// Captured before consolidation: ranking, paging, contexts, credits and metadata.
test('local catalog retains exact pre-refactor rows and verified technology tags', () => {
  assert.deepEqual(
    queries.map((query) => digest(rawSearch(data as RawDataset, query))),
    [
      '388f5fd1c2d2cb22ff44c43ab12034186b40d53eadb1b3144cd98d559c89ee0b',
      '51566283e5e5427f582190fc65992f9561e4937cb800e73e76cfe61baa482dc6',
      '68e47dc062fbd336daf08bc6d26ee7c9eb5e9403294f0389494e9339143762c0',
      '868cc26f517a883e57673d1e9b9db8bb3ea1cdcbffe2a24e20022f04a3c591a8',
      'e85df091ed1e9d30f2e4a1420edb3284d14663c3f964c21d64110d6e9b39710d',
      '403e4e13dbede20dc1a675dd5c83ab8ebac3a087d1bf134cb03292f67304ea01',
      '2f8eb74c7b749b1627cfbd77ae1125c9678d0dc664785a58d51e512b441560e6',
      'bafacca46c85c01e70235f8e1846083c31e1b7e605972ac560f8575a77f93314',
    ],
  );
});
test('public catalog retains its existing privacy projection and response shape', () => {
  assert.deepEqual(
    queries.map((query) =>
      digest(publicSearch(data as unknown as CatalogDataset, query)),
    ),
    [
      '602e9b51a1a0da147e0f065ab35632abde993d3c4b6cce6850c06ba4a9eb87ca',
      'dbad52df86efd44b5869864a998a47569dc69eaeeb586ef6a0caecc82f030131',
      '70662ed9929dcb052d619b7c9065eb2fdad7e93712c64a47e4a51a4bce467169',
      '868cc26f517a883e57673d1e9b9db8bb3ea1cdcbffe2a24e20022f04a3c591a8',
      'e85df091ed1e9d30f2e4a1420edb3284d14663c3f964c21d64110d6e9b39710d',
      'e04de296ec8f408419aabdea2cbf39c7cd48e023c7cfc0bc14fdf00214582acf',
      '6b076b781c9096fa43af8720b23bb7f4a2db3e641c25f24668993d3ddce0f3f8',
      'b6ca4b255ffca8917503fed7a415199dc8f0b56028bff4188563d61b53e98d44',
    ],
  );
});
