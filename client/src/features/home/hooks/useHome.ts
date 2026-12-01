// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 추천의 근거 음식 이름을 원본 식사에서 찾음
// AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
// Changed: 식후 리뷰 목록의 모델 변환 제거 및 공통 추천 진입 규칙·조회 연결
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 홈 추천에 필요한 식사 기록 확인 및 저장 추천 음식명 표시
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 저장 추천을 음식 이름·이유로 표시하고 식사 기록 확인 제거
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 체크인·리뷰 조회와 홈 자동 조회·사용자 재시도 안내 구분

import { useCallback, useEffect, useState } from 'react';
import { useSavedSuggestionsForCheckin } from '../../../data/queries/checkinReferenceQueries';
import { useMealList } from '../../../data/queries/mealLogQueries';
import { useMealDraft, useMeals } from '../../../data/queries/mealQueries';
import { useDeviceReviews } from '../../../data/queries/afterMealReviewQueries';
import { toLegacyMeal } from '../../../data/dto/mealLegacyDto';
import { notifyFirstRequestFailure } from '../../../data/network/apiClient';
import type { ChildProfile } from '../../../types/profile';

export function useHome(profile: ChildProfile) {
  const meals = useMealList(profile.id, null, { notifyFailure: false });
  const saved = useSavedSuggestionsForCheckin(profile.id, { notifyFailure: false });
  const draft = useMealDraft(profile.id);
  const local = useMeals(profile.id);
  const reviews = useDeviceReviews(profile.id);
  const deviceReviews = reviews.data ?? [];
  const deviceReviewDetails = new Map(deviceReviews.map(item => [item.review.mealId, item.detail]));
  const deviceReviewMealIds = new Set(deviceReviewDetails.keys());
  const details = meals.data ?? [];
  const serverMealIds = new Set(details.map(item => item.id));
  const [now, setNow] = useState(() => new Date());
  const refetchMeals = meals.refetch;
  const refetchSaved = saved.refetch;
  const refetchDraft = draft.refetch;
  const refetchLocal = local.refetch;
  const refetchReviews = reviews.refetch;
  const refresh = useCallback(() => Promise.all([
    refetchMeals(), refetchSaved(), refetchDraft(), refetchLocal(), refetchReviews(),
  ]), [refetchMeals, refetchSaved, refetchDraft, refetchLocal, refetchReviews]);
  const refreshByUser = useCallback(async () => {
    const [mealResult, savedResult] = await refresh();
    notifyFirstRequestFailure([mealResult.error, savedResult.error]);
  }, [refresh]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const storedMeals = details.map(toLegacyMeal);
  const suggestions = (saved.data ?? []).map((item) => ({
    id: item.id,
    title: item.whatToTry,
    description: item.whyThisMayHelp,
  }));
  return {
    now,
    deviceMeals: (local.data ?? []).filter(meal => meal.pendingUpload),
    deviceMealsError: local.isError,
    pendingMeals: [
      ...details.filter(item => item.review === null || deviceReviewMealIds.has(item.id))
        .map(item => deviceReviewDetails.get(item.id) ?? item),
      ...deviceReviews.filter(item => !serverMealIds.has(item.review.mealId)).map(item => item.detail),
    ],
    deviceReviewMealIds,
    deviceReviewsError: reviews.isError,
    storedMeals,
    draft: draft.data?.step !== 'complete' ? (draft.data ?? null) : null,
    lastSavedMealId: draft.data?.savedMealId ?? undefined,
    draftLoading: draft.isPending,
    draftError: draft.isError,
    data: { loggedDates: new Set(details.map((item) => item.mealDate)), suggestions },
    loading: meals.isPending || saved.isPending,
    error: meals.isError || saved.isError,
    refreshing: meals.isFetching || saved.isFetching,
    refresh,
    refreshByUser,
  };
}
