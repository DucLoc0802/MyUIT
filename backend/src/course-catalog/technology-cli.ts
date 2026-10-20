import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
  openSync,
  closeSync,
  unlinkSync,
} from 'node:fs';
import { resolve, join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import {
  prepareReview,
  mergeApproved,
  parseDecisions,
  validateApproved,
} from './technology-review';
import { readStoredCatalog } from './catalog-store';
import {
  contrastRatio,
  technologies,
  technologyColors,
  resolveTechnology,
} from './technology-taxonomy';
import { auditProposedPalette } from './technology-palette-audit';

const readJson = (path: string): unknown =>
  JSON.parse(readFileSync(resolve(path), 'utf8'));
const writeNew = (path: string, value: unknown) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
async function main() {
  const [command, mappingPath, sourcePath, decisionOrDirectory, reportPath] =
    process.argv.slice(2);
  if (
    !mappingPath ||
    !sourcePath ||
    !decisionOrDirectory ||
    !['review', 'dry-run', 'apply'].includes(command ?? '') ||
    (command !== 'review' && !reportPath)
  )
    throw new Error(
      'Usage: technology:review -- review <mapping.json> <source.txt> <NEW-directory> OR dry-run|apply <mapping.json> <source.txt> <decisions.json> <NEW-report.json>',
    );
  const source = readFileSync(resolve(sourcePath), 'utf8');
  const review = prepareReview(readJson(mappingPath), source);
  if (command === 'review') {
    const directory = resolve(decisionOrDirectory);
    mkdirSync(directory, { recursive: false });
    writeNew(join(directory, 'candidates.json'), {
      version: 1,
      candidates: review.candidates,
    });
    writeNew(
      join(directory, 'high-candidates.json'),
      review.candidates.filter(
        (c) =>
          c.confidence === 'HIGH' &&
          c.review_status === 'PROPOSED_EXPLICIT' &&
          c.issues.length === 0,
      ),
    );
    writeNew(join(directory, 'pending-review.json'), review.candidates);
    writeNew(join(directory, 'decisions.json'), []);
    writeNew(join(directory, 'taxonomy.json'), technologies);
    if (reportPath)
      writeNew(
        join(directory, 'proposed-palette-audit.json'),
        auditProposedPalette(
          readJson(reportPath),
          review.candidates.map((c) => c.technology),
        ),
      );
    writeNew(join(directory, 'validation-report.json'), review.report);
    const palette = Object.fromEntries(
      technologies.map((t) => {
        const colors = technologyColors(t.id);
        const light = contrastRatio(
            colors.lightBackground,
            colors.lightForeground,
          ),
          dark = contrastRatio(colors.darkBackground, colors.darkForeground);
        if (Math.min(light, dark) < 4.5)
          throw new Error(`Low contrast ${t.id}`);
        return [
          t.id,
          {
            name: t.name,
            category: t.category,
            ...colors,
            lightTextContrast: light,
            darkTextContrast: dark,
          },
        ];
      }),
    );
    writeNew(join(directory, 'solid-palette-report.json'), palette);
    console.log(JSON.stringify(review.report));
    return;
  }
  const decisions = parseDecisions(readJson(decisionOrDirectory));
  const target =
    process.env.COURSE_TECHNOLOGIES_FILE ??
    resolve(__dirname, '../../../data/course-technologies.approved.json');
  // Serialize writers of the optional sidecar; shared course/Prisma tables are read-only.
  const lock = target + '.lock';
  closeSync(openSync(lock, 'wx'));
  const db = new PrismaClient();
  try {
    const current = validateApproved(readJson(target));
    const dataset = await readStoredCatalog(db);
    if (!dataset)
      throw new Error('Import requires current shared courses in PostgreSQL');
    const courses = dataset.courses.filter(
      (c): c is typeof c & { description: string } => c.description !== null,
    );
    const result = mergeApproved(
      current,
      review.candidates,
      decisions,
      courses,
    );
    const report = {
      mode: command,
      ...review.report,
      ...result.report,
      coursesMatched: review.courseCodes.filter((code) =>
        dataset.courses.some((c) => c.code === code),
      ).length,
      coursesWithCandidateMatches: dataset.courses.filter((c) =>
        review.candidates.some((r) => r.courseCode === c.code),
      ).length,
      coursesMissingFromDatabase: [
        ...new Set(
          review.courseCodes.filter(
            (code) => !dataset.courses.some((c) => c.code === code),
          ),
        ),
      ],
      technologiesRecognized: [
        ...new Set(
          review.candidates
            .filter((c) => resolveTechnology(c.technology))
            .map((c) => c.technologyId),
        ),
      ].length,
      publishedAfterApply: result.mapping.relationships.length,
      published:
        command === 'apply'
          ? result.mapping.relationships.length
          : current.relationships.length,
    };
    // Reserve a NEW report before changing the publication sidecar.
    writeNew(resolve(reportPath!), report);
    if (
      result.report.conflicts.length ||
      review.report.missingCourses.length ||
      review.report.missingMappingCourses.length ||
      review.report.unknownTechnologies.length
    )
      throw new Error('Import blocked; inspect the new report');
    if (command === 'apply') {
      const temporary = target + `.${process.pid}.tmp`;
      writeNew(temporary, result.mapping);
      renameSync(temporary, target);
    }
    console.log(JSON.stringify(report));
  } finally {
    try {
      await db.$disconnect();
    } finally {
      unlinkSync(lock);
    }
  }
}
if (require.main === module)
  main().catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : 'Technology import failed',
    );
    process.exitCode = 1;
  });
