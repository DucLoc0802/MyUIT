// Frontend-owned copy of verified legacy pure rules; backend originals are unchanged.
import {
  annotateSections,
  type GroupSection,
} from '../timetable/section-groups.ts';
export interface ImportedSnapshot {
  kind: 'imported';
  importId: string;
  code: string;
  title: string;
  registered: boolean;
  parentClassCode?: string | null;
  component?: string;
}
export function importedSnapshots(value: unknown): ImportedSnapshot[] | null {
  if (
    !Array.isArray(value) ||
    !value.length ||
    !value.every(
      (s) =>
        s &&
        typeof s === 'object' &&
        !Array.isArray(s) &&
        s.kind === 'imported' &&
        typeof s.importId === 'string' &&
        typeof s.code === 'string' &&
        typeof s.title === 'string' &&
        typeof s.registered === 'boolean',
    )
  )
    return null;
  return value as ImportedSnapshot[];
}
export function confirmationGroups<T extends GroupSection>(
  catalog: T[],
  codes: string[],
) {
  const normalized = annotateSections(catalog);
  const groups = new Map<
    string,
    { key: string; parentClassCode: string; codes: string[] }
  >();
  for (const code of [...new Set(codes)]) {
    const section = normalized.find((s) => s.code === code);
    const parent = section?.parentClassCode ?? code;
    const key = `${section?.courseCode ?? code}|${parent}`;
    const group = groups.get(key) ?? {
      key,
      parentClassCode: parent,
      codes: [],
    };
    group.codes.push(code);
    groups.set(key, group);
  }
  return [...groups.values()];
}
