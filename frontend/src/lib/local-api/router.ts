import { handleCatalog } from './catalog.handler.ts';
import { handleEvents } from './events.handler.ts';
import { handleGoals } from './goals.handler.ts';
import { handleImports } from './imports.handler.ts';
import { handleRegistration } from './registration.handler.ts';
import { NOT_HANDLED } from './request.ts';
import { handleWorkspace } from './workspace.handler.ts';

// Browser-local facade: errors and repository transactions propagate unchanged.
export async function handleLocalApi(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<unknown> {
  const url = new URL(path, 'http://local.invalid');
  if (url.origin !== 'http://local.invalid')
    throw new Error('Chỉ hỗ trợ thao tác dữ liệu trên thiết bị.');
  const pathname = decodeURI(url.pathname),
    params = url.searchParams;
  const request = { path, pathname, params, method, body };
  for (const handle of [
    handleWorkspace,
    handleCatalog,
    handleEvents,
    handleGoals,
    handleImports,
    handleRegistration,
  ]) {
    const value = await handle(request);
    if (value !== NOT_HANDLED) return value;
  }
  throw new Error(`Thao tác chưa được hỗ trợ trên thiết bị: ${method} ${path}`);
}
