import { StaticCatalogService } from '../static-catalog.ts';

export async function handleCatalog(request: LocalRequest): Promise<unknown> {
  const { pathname, params } = request;
  if (pathname === '/curricula') return StaticCatalogService.getCurriculaList();
  const curriculum = pathname.match(/^\/curricula\/([^/]+)$/);
  if (curriculum) {
    const value = await StaticCatalogService.getCurriculum(
      curriculum[1]!,
      params.get('specializationId') ?? params.get('specialization') ?? '',
    );
    if (!value) throw new Error('Không tìm thấy chương trình tham khảo.');
    return value;
  }
  if (pathname === '/courses/options') return StaticCatalogService.getOptions();
  if (pathname === '/courses')
    return StaticCatalogService.search({
      ...Object.fromEntries(params),
      page: Math.max(1, Number(params.get('page')) || 1),
      pageSize: Math.min(
        100,
        Math.max(1, Number(params.get('pageSize')) || 20),
      ),
    });
  const course = pathname.match(/^\/courses\/([^/]+)$/);
  if (course) {
    const value = StaticCatalogService.getCourse(course[1]!);
    if (!value) throw new Error('Không tìm thấy môn học.');
    return value;
  }
  return NOT_HANDLED;
}

import { NOT_HANDLED, type LocalRequest } from './request.ts';
