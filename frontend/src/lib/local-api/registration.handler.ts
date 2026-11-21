import { ImportsRepository } from '../../local-db/repositories/imports.repository.ts';
import { RegistrationRepository } from '../../local-db/repositories/registration.repository.ts';
import { localImportPreview } from '../../domain/timetable/uit-import.ts';

export async function handleRegistration(
  request: LocalRequest,
): Promise<unknown> {
  const { pathname, params, method, body } = request;
  if (pathname === '/registration-plans' && method === 'GET')
    return RegistrationRepository.getPlans();
  if (pathname === '/registration-plans/preview' && method === 'POST')
    return RegistrationRepository.previewEvents(
      (body as { eventIds: string[] }).eventIds,
    );
  if (
    (pathname === '/registration-plans/imported' ||
      pathname === '/registration-plans') &&
    method === 'POST'
  ) {
    const data = body as {
      title: string;
      importId?: string;
      codes?: string[];
      eventIds?: string[];
    };
    return RegistrationRepository.savePlan({
      id: crypto.randomUUID(),
      title: data.title,
      name: data.title,
      source: data.importId ? 'imported' : 'events',
      importId: data.importId,
      selectedCodes: data.codes ?? data.eventIds ?? [],
      registeredCodes: [],
      confirmed: false,
    });
  }
  const importedPatch = pathname.match(
    /^\/registration-plans\/imported\/([^/]+)$/,
  );
  if (importedPatch && method === 'PATCH') {
    const plan = await RegistrationRepository.getPlan(importedPatch[1]!);
    if (!plan) throw new Error('Không tìm thấy phương án.');
    const data = body as {
      title: string;
      codes: string[];
      expectedRevision?: string;
    };
    return RegistrationRepository.savePlan({
      ...plan,
      title: data.title,
      name: data.title,
      selectedCodes: data.codes,
      updatedAt: data.expectedRevision ?? plan.updatedAt,
    });
  }
  const registration = pathname.match(
    /^\/registration-plans\/([^/]+)(?:\/(registered-sections|confirmation-impact|revoke-confirmation|occurrences))?$/,
  );
  if (registration) {
    const id = registration[1]!,
      action = registration[2];
    if (action === 'registered-sections' && method === 'POST') {
      const data = body as { codes: string[]; attested: boolean };
      return RegistrationRepository.confirmSections(
        id,
        data.codes,
        data.attested,
      );
    }
    if (action === 'confirmation-impact')
      return RegistrationRepository.impact(
        id,
        params.get('scope') === 'delete' ? 'delete' : 'revoke',
        params.get('groupId') ?? undefined,
      );
    if (action === 'revoke-confirmation' || method === 'DELETE')
      return RegistrationRepository.lifecycle(
        id,
        method === 'DELETE' ? 'delete' : 'revoke',
        body as Parameters<typeof RegistrationRepository.lifecycle>[2],
      );
    const plan = await RegistrationRepository.getPlan(id);
    if (!plan) throw new Error('Không tìm thấy phương án.');
    if (action === 'occurrences') {
      const source = plan.importId
        ? await ImportsRepository.getImport(plan.importId)
        : null;
      if (!source) throw new Error('Phương án thiếu danh mục nguồn.');
      return {
        occurrences: localImportPreview(
          { ...source, selectedCodes: [] },
          plan.selectedCodes,
        ).occurrences,
      };
    }
    if (method === 'PATCH') {
      if ((body as { confirmed: boolean }).confirmed)
        return RegistrationRepository.confirmEvents(id);
      throw new Error('Hãy dùng quản lý xác nhận để chọn giữ hoặc gỡ lịch.');
    }
    return plan;
  }
  return NOT_HANDLED;
}

import { NOT_HANDLED, type LocalRequest } from './request.ts';
