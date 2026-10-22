import { createHash } from 'node:crypto';
import { type CatalogDataset, parseCatalog } from './catalog.rules.ts';

export interface SummaryRecord {
  row: number;
  code: string;
  name: string;
  description: string;
}
export interface ImportReport {
  parsed: number;
  inserted: number;
  updated: number;
  unchanged: number;
  duplicates: string[];
  conflicts: {
    code: string;
    field: string;
    existing: string;
    incoming: string;
  }[];
  invalid: string[];
}

// A boundary requires a standalone row number AND a standalone course code.
// Numbered topics inside a summary therefore remain part of that summary.
export function parseSummaries(text: string, expected = 401) {
  if (text.includes('\ufffd'))
    throw new Error('Invalid UTF-8 replacement character in source');
  const normalized = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const boundary =
    /(?:^|\n)[ \t]*(\d+)[ \t]*\n\s*([A-Z][A-Z0-9_-]*\d[A-Z0-9_-]*)[ \t]*\n/g;
  const matches = [...normalized.matchAll(boundary)];
  const records: SummaryRecord[] = matches.map((match, i) => {
    const lines = normalized
      .slice(
        match.index! + match[0].length,
        matches[i + 1]?.index ?? normalized.length,
      )
      .trim()
      .split('\n');
    const name = lines.shift()?.trim() ?? '';
    return {
      row: Number(match[1]),
      code: match[2]!,
      name,
      description: lines.join('\n').trim(),
    };
  });
  const invalid: string[] = [];
  if (records.length !== expected)
    invalid.push(`Expected ${expected} records; parsed ${records.length}`);
  const duplicates = records
    .filter((r, i) => records.findIndex((v) => v.code === r.code) !== i)
    .map((r) => r.code);
  for (const [i, record] of records.entries()) {
    if (record.row !== i + 1)
      invalid.push(`Unexpected source row ${record.row} at position ${i + 1}`);
    if (!record.name || !record.description)
      invalid.push(`Row ${record.row}: missing name or summary`);
  }
  if (duplicates.length || invalid.length)
    throw new Error(
      JSON.stringify({ parsed: records.length, duplicates, invalid }),
    );
  return records;
}

export function mergeSummaries(
  base: CatalogDataset,
  text: string,
  sourceName: string,
  expected = 401,
) {
  const records = parseSummaries(text, expected);
  const dataset = structuredClone(base);
  const report: ImportReport = {
    parsed: records.length,
    inserted: 0,
    updated: 0,
    unchanged: 0,
    duplicates: [],
    conflicts: [],
    invalid: [],
  };
  const digest = createHash('sha256').update(text).digest('hex');
  for (const record of records) {
    const source = `${sourceName}; SHA256 ${digest}; row ${record.row}; owner-supplied summary, not verified curriculum metadata`;
    const existing = dataset.courses.find((c) => c.code === record.code);
    if (!existing) {
      dataset.courses.push({
        code: record.code,
        name: record.name,
        description: record.description,
        descriptionSource: source,
        credits: null,
        creditsSource: null,
        sourceReference: source,
        classifications: [],
        requirements: [],
      });
      report.inserted++;
      continue;
    }
    for (const field of ['name', 'description'] as const) {
      if (existing[field] && existing[field] !== record[field])
        report.conflicts.push({
          code: record.code,
          field,
          existing: existing[field],
          incoming: record[field],
        });
    }
    if (existing.description === null) {
      existing.description = record.description;
      existing.descriptionSource = source;
      report.updated++;
    } else report.unchanged++;
  }
  return { dataset: parseCatalog(dataset), report };
}
