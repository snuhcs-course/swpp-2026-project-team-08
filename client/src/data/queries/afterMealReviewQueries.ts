// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 사용하지 않는 홈 전용 캐시 무효화 제거
// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 오프라인 리뷰 기기 저장·수동 제출·서버 캐시 갱신 분리와 기기 저장 시 연결 Alert 생략

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { writeMealReview } from '../api/mealReviewApi';
import { readAfterMealDraft, saveAfterMealReview, readDeviceReviews, saveDeviceReview, submitDeviceReview } from '../storage/afterMealReviewStorage';
import type { DeviceReview, ReviewSaveResult } from '../../types/afterMealReview';
import { isConnectionError, notifyRequestFailureFor } from '../network/apiClient';
import { mealKeys, mealLogKeys } from './mealQueryKeys';
import { checkinReferenceKeys } from './checkinReferenceQueries';

export const afterMealKeys = {
  device: (childId: string) => ['device-reviews', childId] as const,
  draft: (childId: string, mealId: string) => ['after-meal-draft', childId, mealId] as const,
  result: (childId: string, mealId: string) => ['after-meal-review', childId, mealId] as const,
};

export function useDeviceReviews(childId: string) {
  return useQuery({
    queryKey: afterMealKeys.device(childId),
    queryFn: () => readDeviceReviews(childId),
    enabled: !!childId,
  });
}

export function useAfterMealDraft(childId: string, mealId: string) {
  return useQuery({
    queryKey: afterMealKeys.draft(childId, mealId),
    queryFn: () => readAfterMealDraft(childId, mealId),
    enabled: !!childId && !!mealId,
  });
}


export function useSaveAfterMealReview() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ review, detail }: DeviceReview): Promise<ReviewSaveResult> => {
      let saved;
      try {
        saved = await writeMealReview(review, detail, { notifyFailure: false });
      } catch (error) {
        if (!isConnectionError(error)) {
          notifyRequestFailureFor(error);
          throw error;
        }
        // 새로 기기에 저장하면 이어지는 완료 화면이 안내하므로, 이미 기기에 있던 리뷰의 재제출 실패만 Alert로 알린다.
        const alreadyOnDevice = (await readDeviceReviews(review.childId))
          .some(item => item.review.mealId === review.mealId);
        if (alreadyOnDevice) notifyRequestFailureFor(error);
        return { kind: 'device', ...await saveDeviceReview({ review, detail }) };
      }
      await saveAfterMealReview(review).catch(() => undefined);
      await submitDeviceReview(review).catch(() => undefined);
      return { kind: 'saved', review, detail: saved };
    },
    retry: false,
    onSuccess: ({ kind, review, detail }) => {
      void client.invalidateQueries({ queryKey: afterMealKeys.device(review.childId) });
      if (kind === 'device') return;
      client.setQueryData(afterMealKeys.result(review.childId, review.mealId), review);
      client.setQueryData(afterMealKeys.draft(review.childId, review.mealId), { ...review, step: 'complete', difficultyInputs: {} });
      client.setQueryData(mealKeys.detail(review.childId, review.mealId), detail);
      void client.invalidateQueries({ queryKey: checkinReferenceKeys.meals(review.childId) });
      void client.invalidateQueries({ queryKey: mealLogKeys.all(review.childId) });
      void client.invalidateQueries({ queryKey: ['suggestions', review.childId] });
    },
  });
}
