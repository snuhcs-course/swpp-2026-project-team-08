// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 서버 발급 id 기준으로 저장 요청·응답 변환 재작성

// AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
// Changed: 고정 조리법 ID를 DTO에서 직접 저장
// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 이미 저장된 식사 응답 구분과 요청별 실패 안내 옵션 전달

import type { Meal as CheckinMeal, ServerMealSaveResult } from '../../types/meal';
import { toMealWrite } from '../dto/mealDto';
import { toMealSaveResult } from '../dto/mealLegacyDto';
import { apiRequest, type RequestFailureOptions } from '../network/apiClient';


export function prepareMealWrite(meal: CheckinMeal) {
  if (new Set(meal.foods.map((food) => food.id)).size !== meal.foods.length) {
    throw new Error('Duplicate meal food ID');
  }
  // 음식·재료 id 는 서버가 발급하므로 보내지 않는다. 앱 안의 임시 id 는 추천 연결을 묶는 데만 쓴다.
  const body = toMealWrite({
    mealDate: meal.mealDate,
    mealType: meal.mealType,
    setting: meal.setting,
    beforePhotoUri: meal.photo?.uri ?? null,
    foods: meal.foods.map((food) => ({
      id: food.id,
      name: food.name,
      ingredients: food.ingredients.map((name) => ({ id: null, name })),
      cookingMethod: food.preparation || null,
      servingNote: food.servingNote || null,
      acceptance: food.acceptance ?? null,
    })),
    suggestionLinks: (meal.suggestionLinks ?? []).map((link) => ({
      suggestionId: link.suggestionId,
      foodId: link.foodId,
    })),
  });
  return { body };
}

export async function writeMeal(
  meal: CheckinMeal, options?: RequestFailureOptions,
): Promise<ServerMealSaveResult> {
  const { body } = prepareMealWrite(meal);
  const response = await apiRequest<unknown>('/api/v1/meals', {
    method: 'PUT',
    body: JSON.stringify(body),
  }, options);
  return toMealSaveResult(response, meal);
}
