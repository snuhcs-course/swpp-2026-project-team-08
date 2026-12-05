// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 저장 목록에 시도한(tried) 추천 포함
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 홈 자동 조회의 실패 Alert 제외 옵션 전달

import type { Suggestion } from '../../types/suggestionRecord';
import { toSuggestion } from '../dto/suggestionDto';
import { apiRequest, type RequestFailureOptions } from '../network/apiClient';

export async function listSavedSuggestions(signal?: AbortSignal, options?: RequestFailureOptions): Promise<Suggestion[]> {
  const response = await apiRequest<unknown>('/api/v1/suggestions', { signal }, options);
  if (!Array.isArray(response)) throw new Error('Invalid saved suggestions');
  const suggestions = response.map(toSuggestion);
  // 저장한 추천과 시도한 추천이 함께 온다.
  if (suggestions.some((suggestion) => suggestion.status !== 'saved' && suggestion.status !== 'tried')) {
    throw new Error('Invalid saved suggestion status');
  }
  return suggestions;
}
