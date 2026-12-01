// AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
// Changed: Send separately tracked ingredient difficulty tags to the review API
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 리뷰 응답을 식사 상세로 받고 난이도 메모는 보내지 않도록 변경
// AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo
// Changed: 식후 어려움 사유 메모 저장
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 요청별 실패 안내 옵션 전달

import type { AfterMealReview } from '../../types/afterMealReview';
import type { MealDetail } from '../../types/mealRecord';
import type { MealReviewDraft } from '../../types/reviewRecord';
import { ingredientId } from '../../rules/ingredientIds';
import { toMealDetail } from '../dto/mealDto';
import { toMealReviewWrite } from '../dto/reviewDto';
import { apiRequest, type RequestFailureOptions } from '../network/apiClient';

export function prepareReviewWrite(review: AfterMealReview, detail: MealDetail): MealReviewDraft {
  if (review.mealId !== detail.id || review.childId !== detail.userId) {
    throw new Error('Review does not match meal');
  }
  const difficultiesFor = (targetId: string) => (review.difficulties[targetId] ?? []).map(tag => ({
    category: tag.category,
    subcategory: tag.subcategory ?? null,
    value: tag.value,
    ...(tag.value === 'other' && tag.note ? { note: tag.note } : {}),
  }));
  return {
    afterPhotoUri: review.afterPhoto?.uri ?? null,
    foodResults: detail.foods.map((food) => {
      const outcome = review.outcomes.find((item) => item.foodId === food.id);
      if (!outcome) throw new Error('Review food is missing');
      const occurrences = new Map<string, number>();
      const ingredientIds = new Map(food.ingredients.map((ingredient) => {
        const key = ingredient.name.trim().toLocaleLowerCase();
        const occurrence = occurrences.get(key) ?? 0;
        occurrences.set(key, occurrence + 1);
        return [ingredientId(food.id, ingredient.name, occurrence), ingredient.id];
      }));
      return {
        foodId: food.id,
        outcome: outcome.decision.confirmed,
        difficulties: difficultiesFor(food.id),
        ingredientOutcomes: outcome.ingredients.map((item) => {
          const id = ingredientIds.get(item.id);
          if (!id) throw new Error('Review ingredient is missing');
          return { ingredientId: id, outcome: item.decision.confirmed, difficulties: difficultiesFor(item.id) };
        }),
      };
    }),
  };
}

export async function writeMealReview(
  review: AfterMealReview, detail: MealDetail, options?: RequestFailureOptions,
): Promise<MealDetail> {
  const body = toMealReviewWrite(prepareReviewWrite(review, detail));
  const response = toMealDetail(await apiRequest<unknown>(
    `/api/v1/meals/${encodeURIComponent(detail.id)}/review`,
    { method: 'PUT', body: JSON.stringify(body) },
    options,
  ));
  if (response.id !== detail.id || response.userId !== detail.userId) {
    throw new Error('Mismatched meal review response');
  }
  return response;
}
