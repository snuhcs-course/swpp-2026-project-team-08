// AI-generated with GPT-6, 2026-11-24, reviewed by Seoyeon Heo
// Changed: 식사 초안 삭제 및 실행 취소
// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: 입력 없는 첫 단계 식사 초안 저장 및 복원 방지
// AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung
// Changed: 편집 추천 연결 복원 및 이전 초안 호환

// AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
// Changed: 이전 초안의 조리법을 지원하는 ID 또는 미입력으로 복원
// AI-generated with GPT-6, 2026-11-23, reviewed by Haechan Jung
// Changed: 식사 완료 기록을 먼저 저장하고 홈 식사 요약의 중복 저장 제거
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 체크인 기기 저장·수동 제출과 입력 검증·기기 쓰기 실패 구분

import { hasMealDraftInput } from '../../rules/mealDraft';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FoodItem, Meal, MealDraft } from '../../types/meal';
import { cookingMethodIds } from '../../types/recordValues';
import { isDraft, isMeal } from './mealValidation';
import { updateHomeRecords } from './homeStorage';
import { DeviceSaveError } from './deviceSaveError';
const draftKey = (id: string) => `nurturebites.meal-draft.${id}.v1`;
const mealsKey = (id: string) => `nurturebites.meals.${id}.v1`;
// One queue per child also serializes final save against pending autosaves.
const queues = new Map<string, Promise<unknown>>();
function queued<T>(childId: string, work: () => Promise<T>): Promise<T> {
  const next = (queues.get(childId) ?? Promise.resolve())
    .catch(() => undefined)
    .then(work);
  queues.set(childId, next);
  void next
    .finally(() => {
      if (queues.get(childId) === next) queues.delete(childId);
    })
    .catch(() => undefined);
  return next;
}
// Compatibility for records written before the feature was removed.
function normalizeStoredFood(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const next = { ...value } as Record<string, unknown>;
  delete next.history;
  delete next.traits;
  // Older entries used source for confirmation and origin for provenance.
  if (next.confirmed === undefined) next.confirmed = next.source === 'parent';
  if (next.origin === 'ai' || next.origin === 'parent') next.source = next.origin;
  delete next.origin;
  if (typeof next.preparation === 'string'
    && !cookingMethodIds.some(method => method === next.preparation)) next.preparation = '';
  return next;
}

function normalizeStoredMeal(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const next = { ...value } as Record<string, unknown>;
  delete next.exposureFoodId;
  if (Array.isArray(next.foods)) next.foods = next.foods.map(normalizeStoredFood);
  if (next.editingFood) next.editingFood = normalizeStoredFood(next.editingFood);
  if (next.step === 'goal') next.step = 'foods';
  return next;
}

export async function readMealDraft(
  childId: string,
): Promise<MealDraft | null> {
  await queues.get(childId)?.catch(() => undefined);
  const raw = await AsyncStorage.getItem(draftKey(childId));
  if (!raw) return null;
  const value: unknown = normalizeStoredMeal(JSON.parse(raw));
  if (!isDraft(value, childId)) throw new Error('Invalid meal draft');
  if (!hasMealDraftInput(value)) return null;
  // Preserve saved receipts and all user-confirmed foods. Old photo fixtures must
  // never reappear as foods the caregiver entered.
  if (value.step === 'complete') return value;
  // 기기 최종 저장은 식사 목록만 원자적으로 갱신하고 기존 초안은 남긴다.
  // 남은 초안이 재개 대상으로 나타나지 않도록 같은 ID의 기기 기록을 확인한다.
  if ((await readMeals(childId)).some((meal) => meal.pendingUpload && meal.id === value.id)) return null;
  const keepFood = (food: FoodItem) => food.source !== 'ai' || food.confirmed === true;
  const foods = value.foods.filter(keepFood);
  const editingFood = value.editingFood && keepFood(value.editingFood) ? value.editingFood : null;
  return {
    ...value,
    foods,
    editingFood,
    editingSuggestionLink: !editingFood ? null : value.editingSuggestionLink === undefined
      ? value.suggestionLinks?.find((link) => link.foodId === editingFood.id) ?? null
      : value.editingSuggestionLink,
    suggestionLinks: value.suggestionLinks?.filter((link) => foods.some((food) => food.id === link.foodId)),
    step: ['method', 'analyzing', 'analysis-error'].includes(value.step) ? 'foods' : value.step,
  };
}
export const saveMealDraft = (draft: MealDraft) =>
  queued(draft.childId, async () => {
    if (!isDraft(draft, draft.childId)) throw new Error('Invalid meal draft');
    if (!hasMealDraftInput(draft)) {
      await AsyncStorage.removeItem(draftKey(draft.childId));
      return;
    }
    await AsyncStorage.setItem(draftKey(draft.childId), JSON.stringify(draft));
  });
export const deleteMealDraft = (childId: string) =>
  queued(childId, () => AsyncStorage.removeItem(draftKey(childId)));
export const restoreMealDraft = (draft: MealDraft) =>
  queued(draft.childId, async () => {
    if (await AsyncStorage.getItem(draftKey(draft.childId))) throw new Error('Draft already exists');
    await AsyncStorage.setItem(draftKey(draft.childId), JSON.stringify(draft));
  });
export async function readMeals(childId: string): Promise<Meal[]> {
  const raw = await AsyncStorage.getItem(mealsKey(childId));
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  const value = Array.isArray(parsed) ? parsed.map(normalizeStoredMeal) : parsed;
  if (!Array.isArray(value) || !value.every((meal) => isMeal(meal, childId)))
    throw new Error('Invalid meals');
  return value;
}
export const readMeal = async (childId: string, mealId: string) =>
  (await readMeals(childId)).find((meal) => meal.id === mealId) ?? null;
export function updateMealFoods(childId: string, mealId: string, foods: FoodItem[]): Promise<Meal> {
  return queued(childId, async () => {
    const meals = await readMeals(childId);
    const index = meals.findIndex((meal) => meal.id === mealId);
    if (index < 0) throw new Error('Meal not found');
    const current = meals[index];
    const next: Meal = {
      ...current,
      foods,
      suggestionLinks: current.suggestionLinks?.filter((link) => foods.some((food) => food.id === link.foodId)),
    };
    if (!isMeal(next, childId)) throw new Error('Invalid edited meal');
    meals[index] = next;
    await AsyncStorage.setItem(mealsKey(childId), JSON.stringify(meals));
    const rawDraft = await AsyncStorage.getItem(draftKey(childId));
    if (rawDraft) {
      const stored: unknown = normalizeStoredMeal(JSON.parse(rawDraft));
      if (isDraft(stored, childId) && stored.step === 'complete' && stored.savedMealId === mealId) {
        await AsyncStorage.setItem(draftKey(childId), JSON.stringify({ ...stored, foods, suggestionLinks: next.suggestionLinks }));
      }
    }
    return next;
  });
}
export const saveDeviceMeal = (meal: Meal): Promise<Meal> =>
  queued(meal.childId, async () => {
    if (!isMeal(meal, meal.childId)) throw new Error('Invalid meal');
    const saved = { ...meal, pendingUpload: true };
    const meals = (await readMeals(meal.childId)).filter((entry) => entry.id !== meal.id);
    await AsyncStorage.setItem(mealsKey(meal.childId), JSON.stringify([...meals, saved])).catch(error => {
      throw new DeviceSaveError(error);
    });
    return saved;
  });
export const saveMeal = (meal: Meal): Promise<Meal> =>
  queued(meal.childId, async () => {
    if (!isMeal(meal, meal.childId)) throw new Error('Invalid meal');
    let meals: Meal[];
    let saved = meal;
    try {
      meals = await readMeals(meal.childId);
      saved = meals.find((entry) => entry.id === meal.id) ?? meal;
    } finally {
      // 목록을 읽지 못한 경우에도 서버 응답으로 초안의 완료 상태를 기록한다.
      await AsyncStorage.setItem(
        draftKey(meal.childId),
        JSON.stringify({ ...saved, step: 'complete', editingFood: null, savedMealId: saved.id }),
      );
    }
    if (!meals.some((entry) => entry.id === saved.id)) meals.push(saved);
    await AsyncStorage.setItem(mealsKey(meal.childId), JSON.stringify(meals));
    return saved;
  });
// 서버 제출이 끝난 기기 기록을 서버 사본으로 교체하며, 다른 작성 중 초안은 보존한다.
export const submitDeviceMeal = (meal: Meal, pendingId: string): Promise<Meal> =>
  queued(meal.childId, async () => {
    if (!isMeal(meal, meal.childId)) throw new Error('Invalid meal');
    const meals = (await readMeals(meal.childId)).filter(entry => entry.id !== pendingId);
    const saved = meals.find(entry => entry.id === meal.id) ?? meal;
    if (!meals.some(entry => entry.id === saved.id)) meals.push(saved);
    await AsyncStorage.setItem(mealsKey(meal.childId), JSON.stringify(meals));
    const raw = await AsyncStorage.getItem(draftKey(meal.childId));
    if (raw && JSON.parse(raw).id === pendingId) {
      await AsyncStorage.removeItem(draftKey(meal.childId));
    }
    return saved;
  });
export const deleteLocalMeal = (childId: string, mealId: string): Promise<void> =>
  queued(childId, async () => {
    const meals = (await readMeals(childId)).filter((meal) => meal.id !== mealId);
    await AsyncStorage.setItem(mealsKey(childId), JSON.stringify(meals));
    await updateHomeRecords(childId, (home) => {
      home.suggestions = home.suggestions.filter((item) => item.recommendation?.mealId !== mealId);
    });
  });
