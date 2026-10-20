import { CatalogDataset } from '../src/course-catalog/catalog.rules';
export function catalogFixture(): CatalogDataset {
  const sourceReference = 'Synthetic test data only; not UIT information';
  const programs = [
    {
      id: 'test-a',
      major: 'Ngành kiểm thử A',
      curriculumVersion: 'Bản thử 1',
      knowledgeGroups: ['Nhóm thử nghiệm'],
      sourceReference,
    },
    {
      id: 'test-b',
      major: 'Ngành kiểm thử A',
      curriculumVersion: 'Bản thử 2',
      knowledgeGroups: ['Nhóm thử nghiệm'],
      sourceReference,
    },
    {
      id: 'test-c',
      major: 'Ngành kiểm thử B',
      curriculumVersion: 'Bản thử 1',
      knowledgeGroups: ['Nhóm khác'],
      sourceReference,
    },
  ];
  const courses: CatalogDataset['courses'] = Array.from(
    { length: 23 },
    (_, i) => ({
      code: `TEST${String(i + 100)}`,
      name: `Môn kiểm thử ${i + 100}`,
      description: null,
      credits: null,
      creditsSource: null,
      sourceReference,
      classifications: [],
      requirements: [],
    }),
  );
  const a = courses[0]!;
  a.name = 'Xử lý dữ liệu thử nghiệm';
  a.description =
    'Mô tả tổng hợp để kiểm thử khả năng đọc thông tin. Đây không phải nội dung môn học UIT.';
  a.credits = 3;
  a.creditsSource = sourceReference;
  a.classifications = [
    {
      programId: 'test-a',
      knowledgeGroup: 'Nhóm thử nghiệm',
      requirementType: 'required',
      sourceReference,
    },
    {
      programId: 'test-b',
      knowledgeGroup: 'Nhóm thử nghiệm',
      requirementType: 'elective',
      sourceReference,
    },
  ];
  a.requirements = [
    {
      programId: 'test-a',
      type: 'prerequisite',
      status: 'known',
      courseCodes: ['TEST101'],
      sourceReference,
    },
    {
      programId: 'test-a',
      type: 'prior',
      status: 'none',
      courseCodes: [],
      sourceReference,
    },
  ];
  courses[1]!.classifications = [
    {
      programId: 'test-a',
      knowledgeGroup: null,
      requirementType: null,
      sourceReference,
    },
  ];
  courses[2]!.classifications = [
    {
      programId: 'test-c',
      knowledgeGroup: 'Nhóm khác',
      requirementType: 'elective',
      sourceReference,
    },
  ];
  return { version: 1, programs, courses };
}
