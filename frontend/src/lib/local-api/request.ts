export const NOT_HANDLED = Symbol('local-api:not-handled');
export interface LocalRequest {
  path: string;
  pathname: string;
  params: URLSearchParams;
  method: string;
  body?: unknown;
}
