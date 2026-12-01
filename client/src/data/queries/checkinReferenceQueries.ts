// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 서버에서 삭제된 재료 카탈로그 조회 Hook 제거
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 홈·체크인 자동 조회의 실패 Alert 제외 옵션 전달

import { useQuery } from '@tanstack/react-query';
import { listSavedSuggestions } from '../api/savedSuggestionListApi';
import { listMealDetails } from '../api/mealReadApi';
import type { RequestFailureOptions } from '../network/apiClient';

export const checkinReferenceKeys = {
  savedSuggestions: (userId: string) => ['saved-suggestions-v1', userId] as const,
  meals: (userId: string) => ['meal-details-v1', userId] as const,
};

export function useSavedSuggestionsForCheckin(
  userId: string, options?: RequestFailureOptions,
) {
  return useQuery({
    queryKey: checkinReferenceKeys.savedSuggestions(userId),
    queryFn: ({ signal }) => listSavedSuggestions(signal, options),
    enabled: !!userId,
  });
}

export function useMealsForCheckin(userId: string, options?: RequestFailureOptions) {
  return useQuery({
    queryKey: checkinReferenceKeys.meals(userId),
    queryFn: ({ signal }) => listMealDetails(signal, options),
    enabled: !!userId,
  });
}
