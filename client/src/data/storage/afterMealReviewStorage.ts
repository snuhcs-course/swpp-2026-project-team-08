// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 계정별 리뷰 기기 저장·수동 제출과 쓰기 실패 구분

import AsyncStorage from '@react-native-async-storage/async-storage';
import { difficultyCategories, outcomeValues, reviewSteps, type AfterMealReview, type AfterMealReviewDraft, type DeviceReview } from '../../types/afterMealReview';
import { toLegacyMeal } from '../dto/mealLegacyDto';
import { isMeal } from './mealValidation';
import { DeviceSaveError } from './deviceSaveError';

const draftKey = (childId: string, mealId: string) => `nurturebites.after-meal.${childId}.${mealId}.draft.v1`;
const resultKey = (childId: string, mealId: string) => `nurturebites.after-meal.${childId}.${mealId}.result.v1`;
const deviceKey = (childId: string) => `nurturebites.device-reviews.${childId}.v1`;
const queues = new Map<string, Promise<unknown>>();
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const validOutcome = (value: unknown) => value === null || outcomeValues.includes(value as never);
const validDecision = (value: unknown) => record(value) && validOutcome(value.confirmed) && validOutcome(value.suggested);

function normalizeStoredReview(value: unknown): unknown {
  if (!record(value)) return value;
  const next = { ...value };
  delete next.goalFeedback;
  if (record(next.suggestionFeedback)) {
    next.suggestionFeedback = Object.fromEntries(Object.entries(next.suggestionFeedback).map(([id, choice]) => [
      id, choice === 'tried' ? { tried: true } : choice === 'notTried' ? { tried: false } : choice,
    ]));
  }
  if (next.step === 'goal') next.step = 'difficulties';
  return next;
}

function validReview(value: unknown, childId: string, mealId: string): value is AfterMealReviewDraft {
  if (!record(value) || value.childId !== childId || value.mealId !== mealId
    || !reviewSteps.includes(value.step as never)
    || !(value.afterPhoto === null || (record(value.afterPhoto)
      && typeof value.afterPhoto.id === 'string' && typeof value.afterPhoto.uri === 'string' && typeof value.afterPhoto.mimeType === 'string'))
    || !Array.isArray(value.outcomes) || !record(value.difficulties) || !record(value.difficultyInputs) || !record(value.suggestionFeedback)
    || !(value.comparisonMethod === null || value.comparisonMethod === 'ai' || value.comparisonMethod === 'manual')) return false;
  if (!value.outcomes.every((food: unknown) => record(food) && typeof food.foodId === 'string'
    && validDecision(food.decision) && Array.isArray(food.ingredients)
    && food.ingredients.every((ingredient: unknown) => record(ingredient)
      && typeof ingredient.id === 'string' && typeof ingredient.name === 'string' && (ingredient.selected === undefined || typeof ingredient.selected === 'boolean') && validDecision(ingredient.decision)))) return false;
  const foodIds = value.outcomes.map((food: { foodId: string }) => food.foodId);
  if (new Set(foodIds).size !== foodIds.length || value.outcomes.some((food: { ingredients: { id: string }[] }) => {
    const ids = food.ingredients.map((ingredient) => ingredient.id);
    return new Set(ids).size !== ids.length;
  })) return false;
  if (!Object.values(value.difficulties).every((tags) => Array.isArray(tags) && tags.every((tag: unknown) =>
    record(tag) && typeof tag.id === 'string' && difficultyCategories.includes(tag.category as never)
      && typeof tag.value === 'string' && (tag.note === undefined || typeof tag.note === 'string') && (tag.subcategory === undefined || typeof tag.subcategory === 'string')))) return false;
  if (!Object.values(value.difficultyInputs).every((input) => record(input)
    && (input.category === null || difficultyCategories.includes(input.category as never))
    && typeof input.value === 'string' && typeof input.note === 'string' && (input.subcategory === undefined || typeof input.subcategory === 'string'))) return false;
  return Object.values(value.suggestionFeedback).every((choice) => record(choice) && typeof choice.tried === 'boolean');
}

function validFinal(value: unknown, childId: string, mealId: string): value is AfterMealReview {
  if (!record(value) || typeof value.savedAt !== 'string'
    || !(value.foodFormKeys === undefined || (record(value.foodFormKeys)
      && Object.values(value.foodFormKeys).every((key) => typeof key === 'string')))) return false;
  const draft = { ...value, step: 'complete', difficultyInputs: {} };
  return validReview(draft, childId, mealId)
    && draft.outcomes.length > 0
    && draft.outcomes.every((food) => food.decision.confirmed !== null
      && food.ingredients.every((ingredient) => ingredient.selected === false || ingredient.decision.confirmed !== null));
}

function queued<T>(key: string, work: () => Promise<T>): Promise<T> {
  const next = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(work);
  queues.set(key, next);
  void next.finally(() => { if (queues.get(key) === next) queues.delete(key); }).catch(() => undefined);
  return next;
}

export async function readAfterMealDraft(childId: string, mealId: string): Promise<AfterMealReviewDraft | null> {
  const key = draftKey(childId, mealId);
  await queues.get(key)?.catch(() => undefined);
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  const value: unknown = normalizeStoredReview(JSON.parse(raw));
  if (!validReview(value, childId, mealId)) throw new Error('Invalid after-meal draft');
  return value;
}

export function saveAfterMealDraft(draft: AfterMealReviewDraft): Promise<void> {
  const key = draftKey(draft.childId, draft.mealId);
  return queued(key, async () => {
    if (!validReview(draft, draft.childId, draft.mealId)) throw new Error('Invalid after-meal draft');
    await AsyncStorage.setItem(key, JSON.stringify(draft));
  });
}

export async function readAfterMealReview(childId: string, mealId: string): Promise<AfterMealReview | null> {
  const raw = await AsyncStorage.getItem(resultKey(childId, mealId));
  if (!raw) return null;
  const value: unknown = normalizeStoredReview(JSON.parse(raw));
  if (!validFinal(value, childId, mealId)) throw new Error('Invalid after-meal review');
  return value;
}

export function saveAfterMealReview(review: AfterMealReview): Promise<AfterMealReview> {
  const key = draftKey(review.childId, review.mealId);
  return queued(key, async () => {
    if (!validFinal(review, review.childId, review.mealId)) throw new Error('Invalid after-meal review');
    const existing = await readAfterMealReview(review.childId, review.mealId);
    if (existing) return existing;
    await AsyncStorage.setItem(resultKey(review.childId, review.mealId), JSON.stringify(review));
    await AsyncStorage.setItem(key, JSON.stringify({ ...review, step: 'complete', difficultyInputs: {} }));
    return review;
  });
}

export async function deleteAfterMealReview(childId: string, mealId: string): Promise<void> {
  await AsyncStorage.multiRemove([draftKey(childId, mealId), resultKey(childId, mealId)]);
  await removeDeviceReview(childId, mealId);
}

function validDeviceReview(value: unknown, childId: string): value is DeviceReview {
  if (!record(value) || !record(value.detail) || typeof value.detail.id !== 'string'
    || !validFinal(value.review, childId, value.detail.id)) return false;
  try {
    const detail = value.detail as DeviceReview['detail'];
    return isMeal(toLegacyMeal(detail), childId) && detail.foods.every(food =>
      food.mealId === detail.id && food.ingredients.every(item => typeof item.id === 'string'));
  } catch { return false; }
}

export async function readDeviceReviews(childId: string): Promise<DeviceReview[]> {
  const raw = await AsyncStorage.getItem(deviceKey(childId));
  if (!raw) return [];
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values) || !values.every(value => validDeviceReview(value, childId))) {
    throw new Error('Invalid device reviews');
  }
  return values;
}

export function saveDeviceReview(value: DeviceReview): Promise<DeviceReview> {
  const childId = value.review.childId;
  return queued(deviceKey(childId), async () => {
    if (!validDeviceReview(value, childId)) throw new Error('Invalid device review');
    const reviews = await readDeviceReviews(childId);
    // A saved review is immutable until the caregiver submits it.
    const existing = reviews.find(item => item.review.mealId === value.review.mealId);
    if (existing) return existing;
    await AsyncStorage.setItem(deviceKey(childId), JSON.stringify([...reviews, value])).catch(error => {
      throw new DeviceSaveError(error);
    });
    return value;
  });
}

// Called only after the server accepted the review; other pending reviews stay intact.
export function submitDeviceReview(review: AfterMealReview): Promise<void> {
  return removeDeviceReview(review.childId, review.mealId);
}

function removeDeviceReview(childId: string, mealId: string): Promise<void> {
  return queued(deviceKey(childId), async () => {
    const reviews = await readDeviceReviews(childId);
    await AsyncStorage.setItem(deviceKey(childId), JSON.stringify(
      reviews.filter(item => item.review.mealId !== mealId),
    ));
  });
}
