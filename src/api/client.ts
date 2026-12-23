import { ApiError, normalizeBackendError } from './errors';

const DEFAULT_API_BASE_URL = 'http://localhost:8080';
// The free demo host stops when idle and is slow to start again. Kept under the 120 s after which
// Vercel gives up on a proxied request, so the user sees our timeout message and not Vercel's error
const DEFAULT_TIMEOUT_MS = 110_000;

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  const baseUrl =
    typeof configured === 'string' && configured.trim().length > 0
      ? configured.trim()
      : DEFAULT_API_BASE_URL;
  return baseUrl.replace(/\/+$/, '');
}

type TokenGetter = () => string | null;
type UnauthenticatedHandler = () => void;
type RefreshHandler = (tokenAtRequest: string | null) => Promise<boolean>;

let tokenGetter: TokenGetter = () => null;
let unauthenticatedHandler: UnauthenticatedHandler | null = null;
let refreshHandler: RefreshHandler | null = null;

export function configureApiClientAuth(options: {
  getToken: TokenGetter;
  refreshSession: RefreshHandler;
  onUnauthenticated: UnauthenticatedHandler;
}): void {
  tokenGetter = options.getToken;
  refreshHandler = options.refreshSession;
  unauthenticatedHandler = options.onUnauthenticated;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  skipRefresh?: boolean;
  credentials?: RequestCredentials;
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const text = await response.text();
  if (!text) {
    return undefined;
  }

  if (contentType.includes('application/json') || contentType.includes('+json')) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return undefined;
    }
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    skipAuth = false,
    skipRefresh = false,
    credentials = 'omit',
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
  } = options;

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;

  const request = async (mayRefresh: boolean): Promise<T> => {
    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const timeoutId = globalThis.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    const requestHeaders: Record<string, string> = {
      Accept: 'application/json, text/plain;q=0.9',
      ...headers,
    };

    if (body !== undefined) {
      requestHeaders['Content-Type'] = 'application/json';
    }

    const tokenAtRequest = skipAuth ? null : tokenGetter();
    if (tokenAtRequest) {
      requestHeaders.Authorization = `Bearer ${tokenAtRequest}`;
    }

    try {
      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        credentials,
        signal: controller.signal,
      });

      const parsedBody = await parseResponseBody(response);

      if (!response.ok) {
        const retryAfterHeader = response.headers.get('Retry-After');
        const retryAfterSeconds =
          retryAfterHeader && /^\d+$/.test(retryAfterHeader) ? Number(retryAfterHeader) : undefined;
        const apiError = normalizeBackendError(parsedBody, response.status, retryAfterSeconds);

        if (apiError.status === 401 && apiError.code === 'UNAUTHENTICATED' && !skipRefresh) {
          if (mayRefresh && refreshHandler) {
            const refreshed = await refreshHandler(tokenAtRequest);
            if (refreshed) {
              return await request(false);
            }
          }
          unauthenticatedHandler?.();
        }

        throw apiError;
      }

      return parsedBody as T;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      if (timedOut) {
        throw new ApiError({ code: 'TIMEOUT_ERROR', status: 0, path: normalizedPath });
      }

      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }

      throw new ApiError({ code: 'NETWORK_ERROR', status: 0, path: normalizedPath });
    } finally {
      globalThis.clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  };

  return request(true);
}
