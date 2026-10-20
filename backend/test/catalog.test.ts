import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCatalog,
  publicCourse,
  searchCatalog,
} from '../src/course-catalog/catalog.rules';
import { catalogFixture } from './catalog.fixture';
import { CatalogService } from '../src/course-catalog/catalog.service';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
test('catalog code/name search preserves exact codes, accents, case and section boundaries', () => {
  const data = parseCatalog(catalogFixture());
  assert.equal(searchCatalog(data, { q: 'test100' }).items[0]!.code, 'TEST100');
  assert.equal(searchCatalog(data, { q: 'XU LY DU LIEU' }).total, 1);
  assert.equal(searchCatalog(data, { q: 'Xử lý dữ liệu' }).total, 1);
  assert.equal(searchCatalog(data, { q: 'TEST100.R11.1' }).total, 0);
  assert.equal(searchCatalog(data, { q: 'nonexistent' }).total, 0);
  const punctuation = catalogFixture();
  punctuation.courses[1]!.name = 'Môn kiểm thử .NET';
  assert.equal(searchCatalog(punctuation, { q: 'kiem thu .NET' }).total, 1);
  const exact = { ...punctuation.courses[1]!, code: 'TEST10' };
  punctuation.courses.push(exact);
  assert.equal(
    searchCatalog(punctuation, { q: 'TEST10' }).items[0]!.code,
    'TEST10',
  );
});
test('catalog classifications belong to program versions; unknown never becomes elective', () => {
  const data = catalogFixture();
  assert.equal(
    searchCatalog(data, { requirementType: 'elective' }).contextRequired,
    true,
  );
  assert.equal(
    searchCatalog(data, { programId: 'test-a', requirementType: 'elective' })
      .total,
    0,
  );
  assert.equal(
    searchCatalog(data, { programId: 'test-b', requirementType: 'elective' })
      .items[0]!.code,
    'TEST100',
  );
  assert.equal(
    searchCatalog(data, {
      programId: 'test-a',
      requirementType: 'required',
      knowledgeGroup: 'Nhóm thử nghiệm',
      major: 'Ngành kiểm thử A',
    }).total,
    1,
  );
  assert.equal(
    searchCatalog(data, { programId: 'test-a', major: 'Ngành kiểm thử B' })
      .total,
    0,
  );
  assert.equal(searchCatalog(data, { major: 'Ngành kiểm thử B' }).total, 1);
  assert.equal(
    searchCatalog(data, { knowledgeGroup: 'Nhóm thử nghiệm' }).contextRequired,
    true,
  );
});
test('catalog pagination is stable, empty input is supported and reads do not mutate data', () => {
  const data = catalogFixture(),
    before = JSON.stringify(data);
  const first = searchCatalog(data, { page: 1, pageSize: 20 }),
    second = searchCatalog(data, { page: 2, pageSize: 20 });
  assert.equal(first.items.length, 20);
  assert.equal(second.items.length, 3);
  assert.equal(
    new Set([...first.items, ...second.items].map((c) => c.code)).size,
    23,
  );
  assert.equal(
    searchCatalog(parseCatalog({ version: 1, programs: [], courses: [] }), {})
      .catalogCount,
    0,
  );
  assert.equal(JSON.stringify(data), before);
});
test('catalog projections keep descriptions/nulls and distinct verified relationships without private metadata', () => {
  const data = catalogFixture(),
    course = publicCourse(data.courses[0]!);
  assert.equal(course.requirements[0]!.status, 'known');
  assert.equal(course.requirements[1]!.status, 'none');
  assert.equal(
    course.requirements.some((r) => r.type === 'corequisite'),
    false,
  );
  assert.equal(publicCourse(data.courses[1]!).description, null);
  assert.equal(JSON.stringify(course).includes('sourceReference'), false);
  assert.equal(JSON.stringify(course).includes('creditsSource'), false);
});
test('catalog ingestion rejects duplicate/section identities, unverified credits/groups and document fields', () => {
  const bad = (change: (data: ReturnType<typeof catalogFixture>) => void) => {
    const data = catalogFixture();
    change(data);
    assert.throws(() => parseCatalog(data));
  };
  bad((d) => d.courses.push(d.courses[0]!));
  bad((d) => {
    d.courses[0]!.code = 'TEST100.R11';
  });
  bad((d) => {
    d.courses[0]!.creditsSource = null;
  });
  bad((d) => {
    d.courses[0]!.credits = -1;
  });
  bad((d) => {
    d.courses[0]!.classifications[0]!.knowledgeGroup = 'Unverified';
  });
  bad((d) => {
    Object.assign(d.courses[0]!, {
      syllabusUrl: 'https://example.com/private',
    });
  });
  bad((d) => {
    d.courses[0]!.requirements[0]!.status = 'none';
  });
});

test('catalog startup validates operator data, recommends only exact unambiguous profiles and fails closed', () => {
  const directory = mkdtempSync(join(tmpdir(), 'myuit-catalog-rules-'));
  const file = join(directory, 'catalog.json');
  const previous = process.env.COURSE_CATALOG_FILE;
  try {
    process.env.COURSE_CATALOG_FILE = file;
    const data = catalogFixture();
    writeFileSync(file, JSON.stringify(data));
    const service = new CatalogService();
    assert.equal(
      service.options({
        major: 'Ngành kiểm thử A',
        curriculumVersion: 'Bản thử 1',
      }).recommendedProgramId,
      'test-a',
    );
    assert.equal(
      service.options({
        major: 'Ngành kiểm thử A',
        curriculumVersion: 'Unknown',
      }).recommendedProgramId,
      null,
    );
    data.programs.push({ ...data.programs[0]!, id: 'test-other' });
    writeFileSync(file, JSON.stringify(data));
    assert.equal(
      new CatalogService().options({
        major: 'Ngành kiểm thử A',
        curriculumVersion: 'Bản thử 1',
      }).recommendedProgramId,
      null,
    );
    writeFileSync(file, '{invalid');
    assert.throws(
      () => new CatalogService().search({}),
      /Danh mục môn học tạm thời/,
    );
    // A running valid snapshot is not replaced by a later malformed file.
    assert.equal(service.search({}).catalogCount, 23);
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
    if (previous === undefined) delete process.env.COURSE_CATALOG_FILE;
    else process.env.COURSE_CATALOG_FILE = previous;
  }
});
