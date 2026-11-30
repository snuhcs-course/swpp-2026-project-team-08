// AI-generated with GPT-6, 2026-11-30, reviewed by Haechan Jung
// Changed: 서버 요청 실패를 공통 UI에 전달

export type RequestFailureKind = 'connection' | 'request';

const listeners = new Set<(kind: RequestFailureKind) => void>();

export function subscribeRequestFailures(listener: (kind: RequestFailureKind) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function notifyRequestFailure(kind: RequestFailureKind): void {
  for (const listener of listeners) {
    // 안내 실패가 원래 요청 오류를 덮어쓰지 않는다.
    try { listener(kind); } catch { /* The caller still receives the request error. */ }
  }
}
