import { validateNormalizedSource } from '../../domain/timetable/normalized-import.ts';
import { sectionOccurrences } from '../../domain/timetable/timetable-core.ts';
import { ImportsRepository } from '../../local-db/repositories/imports.repository.ts';
import { annotateSections } from '../../domain/timetable/section-groups.ts';
import { localImportPreview } from '../../domain/timetable/uit-import.ts';

export async function handleImports(request: LocalRequest): Promise<unknown> {
  const { pathname, method, body } = request;
  if (pathname === '/timetable-imports/latest') {
    const item = await ImportsRepository.getLatestImport();
    return item ? { ...item, selectedCodes: [] } : null;
  }
  if (pathname === '/timetable-imports/normalized' && method === 'POST') {
    const data = body as { id?: string; fileName: string; sheets: unknown };
    const parsed = validateNormalizedSource(data.sheets);
    const saved = await ImportsRepository.saveImport({
      id: data.id ?? crypto.randomUUID(),
      fileName: data.fileName,
      sections: annotateSections(parsed.sections),
      localSource: parsed.sheets,
      importedAt: new Date().toISOString(),
    });
    return { ...saved, selectedCodes: [] };
  }
  const timetable = pathname.match(
    /^\/timetable-imports\/([^/]+)(?:\/(schedule|preview))?$/,
  );
  if (timetable) {
    const item = await ImportsRepository.getImport(timetable[1]!);
    if (!item) throw new Error('Không tìm thấy danh mục thời khóa biểu nguồn.');
    if (timetable[2] === 'preview')
      return localImportPreview(
        { ...item, selectedCodes: [] },
        (body as { codes: string[] }).codes,
      );
    if (timetable[2] === 'schedule') {
      const occurrences = item.sections.flatMap((s) =>
        sectionOccurrences(s).map((o) => ({
          ...o,
          id: `${item.id}:${o.code}:${o.date}:${o.meetingIndex}`,
        })),
      );
      if (occurrences.length > 50000)
        throw new Error('Danh mục vượt 50.000 buổi học.');
      return { occurrences };
    }
    return { ...item, selectedCodes: [] };
  }
  return NOT_HANDLED;
}

import { NOT_HANDLED, type LocalRequest } from './request.ts';
