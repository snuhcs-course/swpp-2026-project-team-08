// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: 입력 없는 첫 단계 식사 초안 저장 및 복원 방지

// AI-generated with GPT-6, 2026-11-17, reviewed by Haechan Jung
// Changed: 현지 시각별 식사 유형 기본값과 선택 장소 저장
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천에서 식사 음식을 만드는 규칙 추가

import { localDate, validDate } from '../../util/date';
import { newFood } from '../../rules/foodDraft';
import {
  type FoodItem,
  type Meal,
  type MealDraft,
} from '../../types/meal';
import type { MealSuggestionOption } from './types';
export const newId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function mealTypeAt(date: Date): Meal['mealType'] {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 15) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'snack';
}
export const newDraft = (childId: string, createdAt = new Date()): MealDraft => {
  const initialMealDate = localDate(createdAt);
  const initialMealType = mealTypeAt(createdAt);
  return {
    id: newId(),
    childId,
    mealDate: initialMealDate,
    initialMealDate,
    initialMealType,
    mealType: initialMealType,
    setting: null,
    photo: null,
    foods: [],
    step: 'details',
    editingFood: null,
    savedMealId: null,
  };
};
/** 추천을 식사에 옮길 때 쓰는 음식. 이름과 재료는 추천을 따르고 나머지는 미입력으로 둔다. */
export function foodFromSuggestion(suggestion: MealSuggestionOption): FoodItem {
  return {
    ...newFood(),
    name: suggestion.title.trim(),
    ingredients: [...new Set((suggestion.ingredients ?? []).map((item) => item.trim()).filter(Boolean))],
    confirmed: true,
  };
}
export const confirmFoods = (foods: FoodItem[]): FoodItem[] =>
  foods.map((food) => ({ ...food, name: food.name.trim(), confirmed: true }));
export function mealFromDraft(draft: MealDraft): Meal {
  if (
    !validDate(draft.mealDate) ||
    !draft.mealType ||
    !draft.foods.length ||
    draft.foods.some((food) => !food.name.trim() || food.confirmed !== true)
  )
    throw new Error('Invalid meal');
  return {
    id: draft.id,
    childId: draft.childId,
    mealDate: draft.mealDate,
    mealType: draft.mealType,
    setting: draft.setting,
    photo: draft.photo,
    foods: draft.foods,
    suggestionLinks: draft.suggestionLinks ?? [],
    savedAt: new Date().toISOString(),
  };
}

export function getIngredientInput(
  input: string,
  selected: string[],
) {
  const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
  const query = normalize(input);
  const existing = new Set(selected.map(normalize));
  return { name: input.trim(), canAdd: !!query && !existing.has(query) };
}
