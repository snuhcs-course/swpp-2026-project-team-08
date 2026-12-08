// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 안내·재시도의 공통 오류 판별과 첫 실패 안내·자동 요청 안내 제외
// AI-generated with Claude Fable 5.2, 2026-12-08, reviewed by Luna Kim
// Changed: 서버 요청 응답 시간 Telemetry 기록

import Constants from 'expo-constants';
import { apiEndpointName, requestFailureDetails } from '../../rules/telemetry';
import { notifyRequestFailure, type RequestFailureKind } from '../../util/requestFailureNotice';
import { logTelemetryEvent } from '../device/telemetry';
import { readSession, saveSession, type AuthSession } from '../storage/authStorage';

export class ApiError extends Error {
  status: number;
  errorCode: string;
  constructor(status: number, errorCode: string) {
    super(errorCode);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

class ConnectionError extends Error {
  constructor(cause: unknown) {
    super('Network request failed', { cause });
    this.name = 'ConnectionError';
  }
}

export function requestFailureKind(error: unknown): RequestFailureKind | null {
  if (error instanceof ConnectionError) return 'connection';
  if (error instanceof ApiError) return 'request';
  return null;
}

export function isConnectionError(error: unknown): boolean {
  return requestFailureKind(error) === 'connection';
}

// 앱이 직접 취소한 요청인지 검사
function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

async function fetchResponse(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted || isAbort(error)) throw error;

    // 직접 취소한 Abort가 아니라면 Connection 문제로 return
    throw new ConnectionError(error);
  }
}

async function readResponse(response: Response): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    if (isAbort(error)) throw error;

    // 직접 취소한 Abort가 아니라면 Connection 문제로 return
    throw new ConnectionError(error);
  }
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError(response.status, response.ok ? 'INVALID_RESPONSE' : 'UNKNOWN');
  }
  if (!response.ok) {
    const code = data && typeof data === 'object' && 'error_code' in data && typeof data.error_code === 'string'
      ? data.error_code : 'UNKNOWN';
    throw new ApiError(response.status, code);
  }
  return data;
}

function metroHostname(): string | undefined {
  const extra = Constants as unknown as {
    expoConfig?: { hostUri?: string };
    expoGoConfig?: { debuggerHost?: string };
    debuggerHost?: string;
  };
  const candidates = [
    extra.expoConfig?.hostUri,
    extra.expoGoConfig?.debuggerHost,
    extra.debuggerHost,
  ];
  for (const value of candidates) {
    if (!value) continue;
    const host = value.replace(/^\w+:\/\//, '').split('/')[0]?.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') return host;
  }
  return undefined;
}

export function apiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv;
  const host = metroHostname();
  return `http://${host ?? 'localhost'}:8000`;
}

let refreshInFlight: Promise<AuthSession> | null = null;

async function refreshSession(session: AuthSession): Promise<AuthSession> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const response = await fetchResponse(`${apiBaseUrl()}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: session.refreshToken }),
      });
      if (!response.ok) throw new ApiError(response.status, 'UNAUTHENTICATED');
      const tokens = await readResponse(response);
      if (!tokens || typeof tokens !== 'object' || !('access_token' in tokens)
        || !('refresh_token' in tokens) || typeof tokens.access_token !== 'string'
        || typeof tokens.refresh_token !== 'string') throw new ApiError(response.status, 'INVALID_RESPONSE');
      const current = await readSession();
      if (!current || current.user.id !== session.user.id || current.refreshToken !== session.refreshToken) {
        throw new ApiError(401, 'UNAUTHENTICATED');
      }
      const next = { ...current, accessToken: tokens.access_token, refreshToken: tokens.refresh_token };
      await saveSession(next);
      return next;
    })().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

export type RequestFailureOptions = { notifyFailure?: boolean };

export function notifyRequestFailureFor(error: unknown): boolean {
  const kind = requestFailureKind(error);
  if (!kind) return false;
  notifyRequestFailure(kind);
  return true;
}

export function notifyFirstRequestFailure(errors: readonly unknown[]): void {
  for (const error of errors) {
    if (notifyRequestFailureFor(error)) return;
  }
}

/** Reports how long a finished request took. A cancelled request has no response time. */
function trackApiResponse(path: string, init: RequestInit, startedAt: number, error?: unknown) {
  if (error !== undefined && (init.signal?.aborted || isAbort(error))) return;
  const failure = error === undefined ? undefined : requestFailureDetails(error);
  logTelemetryEvent('api_response', {
    endpoint: apiEndpointName(path),
    method: (init.method ?? 'GET').toUpperCase(),
    duration_ms: Date.now() - startedAt,
    ok: failure ? 0 : 1,
    reason: failure?.reason,
    status: failure?.status,
  });
}

export async function apiRequest<T>(
  path: string, init: RequestInit = {}, { notifyFailure = true }: RequestFailureOptions = {},
): Promise<T> {
  const startedAt = Date.now();
  try {
    const result = await performApiRequest<T>(path, init);
    trackApiResponse(path, init, startedAt);
    return result;
  } catch (error) {
    trackApiResponse(path, init, startedAt, error);
    if (notifyFailure && !init.signal?.aborted && !isAbort(error)) {
      notifyRequestFailureFor(error);
    }
    throw error;
  }
}

async function performApiRequest<T>(path: string, init: RequestInit): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const session = await readSession();
  if (session?.accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }
  let response = await fetchResponse(`${apiBaseUrl()}${path}`, { ...init, headers });
  if (response.status === 401 && session && path !== '/api/v1/auth/refresh'
    && path !== '/api/v1/auth/login' && path !== '/api/v1/auth/signup') {
    const current = await readSession();
    const renewed = current?.accessToken !== session.accessToken && current
      ? current : await refreshSession(session);
    headers.set('Authorization', `Bearer ${renewed.accessToken}`);
    response = await fetchResponse(`${apiBaseUrl()}${path}`, { ...init, headers });
  }
  if (response.status === 204) return undefined as T;
  return await readResponse(response) as T;
}
