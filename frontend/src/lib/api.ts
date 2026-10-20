let csrfToken = '';
export const SESSION_EXPIRED_EVENT = 'myuit:session-expired';
export function setCsrfToken(value: string) {
  csrfToken = value;
}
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
  // A delayed response from an older login must not expire the current one.
  const requestSessionToken = csrfToken;
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(body !== undefined && !multipart
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(method !== 'GET' ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      ...(body !== undefined
        ? { body: multipart ? body : JSON.stringify(body) }
        : {}),
    });
  } catch {
    throw new ApiError(
      'Không thể kết nối máy chủ. Kiểm tra kết nối và thử lại; nội dung đang nhập vẫn được giữ.',
      0,
    );
  }
  if (
    response.status === 502 ||
    response.status === 503 ||
    response.status === 504
  )
    throw new ApiError(
      'Máy chủ tạm thời chưa sẵn sàng. Vui lòng thử lại.',
      response.status,
    );
  if (response.status === 204) return undefined as T;
  const value: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (
      response.status === 401 &&
      requestSessionToken === csrfToken &&
      !path.startsWith('/auth/') &&
      typeof window !== 'undefined'
    )
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    const message =
      value &&
      typeof value === 'object' &&
      'error' in value &&
      value.error &&
      typeof value.error === 'object' &&
      'message' in value.error &&
      typeof value.error.message === 'string'
        ? value.error.message
        : 'Không thể kết nối máy chủ. Vui lòng thử lại.';
    throw new ApiError(message, response.status);
  }
  return value as T;
}
