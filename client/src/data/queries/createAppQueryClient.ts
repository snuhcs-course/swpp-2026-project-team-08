// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 연결·서버 오류 자동 재시도 제외와 공통 오프라인 요청 정책

import { QueryClient, type DefaultOptions } from '@tanstack/react-query';
import { requestFailureKind } from '../network/apiClient';

export function createAppQueryClient(defaults: DefaultOptions = {}): QueryClient {
  return new QueryClient({ defaultOptions: {
    ...defaults,
    queries: {
      staleTime: 30_000,
      networkMode: 'always',
      ...defaults.queries,
      retry: (failureCount, error) => requestFailureKind(error) === null && failureCount < 1,
    },
    mutations: { networkMode: 'always', ...defaults.mutations },
  } });
}
