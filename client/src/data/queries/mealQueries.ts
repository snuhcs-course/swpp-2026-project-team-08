// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-21, reviewed by Haechan Jung
// Changed: 서버 식사 저장 성공과 기기 사본 저장 실패 분리
// AI-generated with GPT-6, 2026-11-23, reviewed by Haechan Jung
// Changed: 기기 저장 결과와 무관하게 식사 목록·초안 캐시 갱신
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 식사 저장 시 연결된 홈 추천 카드의 시도 상태 갱신
// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 서버 저장 결과 반영·체크인 기기 저장·수동 제출과 기기 저장 시 연결 Alert 생략

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateReviewMealFoods } from '../api/mealFoodsApi';
import { getMealDetail } from '../api/mealReadApi';
import { writeMeal } from '../api/mealWriteApi';
import { isConnectionError, notifyRequestFailureFor } from '../network/apiClient';
import { toLegacyMeal } from '../dto/mealLegacyDto';
import { readMealDraft, readMeals, saveMeal, saveDeviceMeal, submitDeviceMeal } from '../storage/mealStorage';
import type { FoodItem, Meal, MealSaveResult } from '../../types/meal';
import type { Suggestion } from '../../types/suggestionRecord';
import { mealKeys, mealLogKeys } from './mealQueryKeys';
import { checkinReferenceKeys } from './checkinReferenceQueries';
import { suggestionKey } from './suggestionQueries';

export { mealKeys } from './mealQueryKeys';

export const useMealDraft = (childId: string) =>
  useQuery({
    queryKey: mealKeys.draft(childId),
    queryFn: () => readMealDraft(childId),
    enabled: !!childId,
  });
export const useMealDetail = (childId: string, id: string) =>
  useQuery({
    queryKey: mealKeys.detail(childId, id),
    queryFn: ({ signal }) => getMealDetail(id, signal),
    enabled: !!childId && !!id,
  });
export const useMeal = (childId: string, id: string) =>
  useQuery({
    queryKey: mealKeys.detail(childId, id),
    queryFn: ({ signal }) => getMealDetail(id, signal),
    select: toLegacyMeal,
    enabled: !!childId && !!id,
  });
export const useMeals = (childId: string) =>
  useQuery({
    queryKey: ['meals', childId],
    queryFn: () => readMeals(childId),
    enabled: !!childId,
  });
export function useUpdateMealFoods() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ childId, mealId, foods }: { childId: string; mealId: string; foods: FoodItem[] }) => {
      const existing = await getMealDetail(mealId);
      if (existing.userId !== childId) throw new Error('Mismatched meal owner');
      const { detail, foodIdMap } = await updateReviewMealFoods(
        mealId, foods, existing.foods.map((food) => food.id),
      );
      if (detail.userId !== childId) throw new Error('Mismatched meal owner');
      return { detail, meal: toLegacyMeal(detail), foodIdMap };
    },
    onSuccess: ({ detail }) => {
      client.setQueryData(mealKeys.detail(detail.userId, detail.id), detail);
      void client.invalidateQueries({ queryKey: ['meals', detail.userId] });
      void client.invalidateQueries({ queryKey: mealKeys.draft(detail.userId) });
      void client.invalidateQueries({ queryKey: mealLogKeys.all(detail.userId) });
      void client.invalidateQueries({ queryKey: checkinReferenceKeys.meals(detail.userId) });
    },
  });
}
export function useSaveMeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (meal: Meal): Promise<MealSaveResult> => {
      try {
        return await writeMeal(meal, { notifyFailure: false });
      } catch (error) {
        // 새로 기기에 저장하면 이어지는 완료 화면이 안내하므로, 화면이 바뀌지 않는 실패만 Alert로 알린다.
        if (!isConnectionError(error) || meal.pendingUpload) notifyRequestFailureFor(error);
        if (!isConnectionError(error)) throw error;
        return { kind: 'device', meal: await saveDeviceMeal(meal) };
      }
    },
    retry: false,
    onSuccess: ({ kind, meal }, submitted) => {
      if (kind === 'device') {
        void client.invalidateQueries({ queryKey: ['meals', meal.childId] });
        void client.invalidateQueries({ queryKey: mealKeys.draft(meal.childId) });
        return;
      }
      for (const link of meal.suggestionLinks ?? []) {
        client.setQueryData<Suggestion>(suggestionKey(meal.childId, link.suggestionId),
          card => card && { ...card, status: 'tried' });
      }
      // 기기 사본은 별도로 저장하며, 실패해도 서버 저장 성공을 취소하지 않는다.
      const store = submitted.pendingUpload
        ? submitDeviceMeal(meal, submitted.id)
        : saveMeal(meal);
      void store.finally(() => {
        void client.invalidateQueries({ queryKey: ['meals', meal.childId] });
        void client.invalidateQueries({ queryKey: mealKeys.draft(meal.childId) });
      }).catch(() => {
        // 기기 저장 실패로 식사 재제출을 요구하지 않는다.
      });
      void client.invalidateQueries({ queryKey: mealKeys.detail(meal.childId, meal.id) });
      void client.invalidateQueries({ queryKey: mealLogKeys.all(meal.childId) });
      void client.invalidateQueries({ queryKey: checkinReferenceKeys.meals(meal.childId) });
    },
  });
}
