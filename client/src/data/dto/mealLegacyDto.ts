// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 음식 단위 추천 연결로 재료 연결 제거
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 서버 저장 결과를 체크인 식사 모델로 변환

import type { Meal as LegacyMeal, ServerMealSaveResult } from '../../types/meal';
import { toMealDetail } from './mealDto';
import { object } from './values';
import type { MealDetail } from '../../types/mealRecord';

export function toLegacyMeal(detail: MealDetail): LegacyMeal {
  return {
    id: detail.id,
    childId: detail.userId,
    mealDate: detail.mealDate,
    mealType: detail.mealType,
    setting: detail.setting,
    photo: detail.beforePhotoUri
      ? { id: detail.beforePhotoUri, uri: detail.beforePhotoUri, mimeType: 'image/jpeg' }
      : null,
    savedAt: detail.savedAt,
    foods: detail.foods.map((food) => ({
      id: food.id,
      name: food.name,
      ingredients: food.ingredients.map((ingredient) => ingredient.name),
      preparation: food.cookingMethod ?? '',
      servingNote: food.servingNote ?? '',
      source: 'parent',
      confirmed: true,
      acceptance: food.acceptance,
    })),
    suggestionLinks: detail.suggestionLinks.map((link) => ({
      suggestionId: link.suggestionId,
      foodId: link.foodId,
      title: link.suggestion.whatToTry,
      description: link.suggestion.whyThisMayHelp,
      servingTip: link.suggestion.servingTip ?? undefined,
    })),
  };
}

/** 신규 저장과 중복 응답 모두 서버 식사 상세를 같은 모델로 변환한다. */
export function toMealSaveResult(value: unknown, submitted: LegacyMeal): ServerMealSaveResult {
  const dto = object(value);
  if (dto.already_saved !== undefined && typeof dto.already_saved !== 'boolean') {
    throw new Error('Invalid meal save response');
  }
  const detail = toMealDetail(dto);
  if (detail.userId !== submitted.childId || detail.mealDate !== submitted.mealDate
    || detail.mealType !== submitted.mealType || detail.setting !== submitted.setting
    || detail.beforePhotoUri !== (submitted.photo?.uri ?? null)
    || detail.foods.length !== submitted.foods.length) {
    throw new Error('Mismatched meal response');
  }
  const meal = toLegacyMeal(detail);
  return {
    kind: dto.already_saved ? 'duplicate' : 'saved',
    meal: {
      ...meal,
      // 사진의 기기 파일 정보와 연결할 때 표시한 추천 문구는 서버가 보관하지 않는다.
      photo: submitted.photo,
      suggestionLinks: meal.suggestionLinks?.map(link => ({
        ...link,
        ...submitted.suggestionLinks?.find(original => original.suggestionId === link.suggestionId),
        foodId: link.foodId,
      })),
    },
  };
}
