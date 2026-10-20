import { readFileSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { parseCatalog, type CatalogDataset } from './catalog.rules';
import { mergeCatalog } from './catalog-merge';

// Operator-only curation. No scraping, HTTP writes, inferred classifications or in-place replacement.
export async function ingestCatalog(
  input: string,
  basePath: string,
  output: string,
) {
  const base = parseCatalog(JSON.parse(readFileSync(basePath, 'utf8')));
  let incoming: CatalogDataset;
  if (extname(input).toLowerCase() === '.json')
    incoming = parseCatalog(JSON.parse(readFileSync(input, 'utf8')));
  else if (extname(input).toLowerCase() === '.csv') {
    const sheet = await new ExcelJS.Workbook().csv.readFile(input);
    const fields = [
      'code',
      'name',
      'description',
      'credits',
      'programId',
      'knowledgeGroup',
      'requirementType',
      'recommendedSemester',
      'electiveGroup',
      'sourceReference',
    ];
    if (
      !fields.every(
        (key, i) =>
          String(sheet.getRow(1).getCell(i + 1).value ?? '').replace(
            /^\ufeff/,
            '',
          ) === key,
      )
    )
      throw new Error('CSV header must be: ' + fields.join(','));
    const courses: CatalogDataset['courses'] = [];
    for (let row = 2; row <= sheet.rowCount; row++) {
      const values = fields.map((_, i) =>
        String(sheet.getRow(row).getCell(i + 1).value ?? '').trim(),
      );
      if (values.every((x) => !x)) continue;
      const [
        code,
        name,
        description,
        creditText,
        programId,
        knowledgeGroup,
        requirementType,
        semesterText,
        electiveGroup,
        sourceReference,
      ] = values as [
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
        string,
      ];
      if (programId && !base.programs.some((p) => p.id === programId))
        throw new Error(
          `CSV row ${row}: programId is not in the reviewed base catalog`,
        );
      const source = sourceReference;
      courses.push({
        code,
        name,
        description: description || null,
        credits: creditText ? Number(creditText) : null,
        sourceReference: source,
        creditsSource: creditText ? source : null,
        classifications: programId
          ? [
              {
                programId,
                knowledgeGroup: knowledgeGroup || null,
                requirementType:
                  (requirementType as 'required' | 'elective' | 'optional') ||
                  null,
                sourceReference: source,
                ...(semesterText
                  ? { recommendedSemester: Number(semesterText) }
                  : {}),
                ...(electiveGroup ? { electiveGroup } : {}),
              },
            ]
          : [],
        requirements: [],
      });
    }
    incoming = parseCatalog({ version: 1, programs: base.programs, courses });
  } else throw new Error('Input must be curated JSON or CSV');
  const { dataset: merged, conflicts } = mergeCatalog(base, incoming);
  writeFileSync(output, JSON.stringify(merged, null, 2) + '\n', {
    encoding: 'utf8',
    flag: 'wx',
  });
  writeFileSync(
    output + '.report.json',
    JSON.stringify({ conflicts }, null, 2) + '\n',
    { flag: 'wx' },
  );
  return merged;
}
if (require.main === module) {
  const [input, basePath, output] = process.argv.slice(2);
  if (!input || !basePath || !output) {
    console.error(
      'Usage: catalog:ingest -- <curated.json|csv> <base.json> <new-output.json>',
    );
    process.exitCode = 1;
  } else
    ingestCatalog(resolve(input), resolve(basePath), resolve(output))
      .then((d) =>
        console.log(
          `Prepared ${d.courses.length} courses in a NEW file; production catalog is unchanged.`,
        ),
      )
      .catch((e: unknown) => {
        console.error(e instanceof Error ? e.message : 'Invalid catalog');
        process.exitCode = 1;
      });
}
