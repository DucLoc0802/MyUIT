import { handleLocalApi } from './local-api.ts';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  try {
    return (await handleLocalApi(path, method, body)) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      error instanceof Error ? error.message : 'Lỗi xử lý dữ liệu cục bộ.',
      500,
    );
  }
}
