// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Telemetry 매개변수를 계산하는 순수 규칙

import type { DifficultyTag, FoodOutcome } from '../types/afterMealReview';
import type { FoodItem } from '../types/meal';
import type { TelemetryFlag } from '../types/telemetry';

const flag = (value: boolean): TelemetryFlag => (value ? 1 : 0);

/** Which optional food fields were filled. Field contents are never reported. */
export function foodDetailFlags(food: FoodItem) {
  return {
    has_ingredients: flag(food.ingredients.length > 0),
    has_cooking_method: flag(!!food.preparation),
    has_serving_detail: flag(!!food.servingNote.trim()),
    has_acceptance: flag(food.acceptance !== null && food.acceptance !== undefined),
    ingredient_count: food.ingredients.length,
  };
}

/** Whole seconds since `startedAt`; undefined when the start was not observed. */
export function elapsedSeconds(startedAt: number | null, now: number): number | undefined {
  if (startedAt === null || now < startedAt) return undefined;
  return Math.round((now - startedAt) / 1000);
}

/**
 * Food counts per outcome and how many not-eaten foods have a reason.
 * A food is not eaten when its outcome is anything other than `eaten`.
 * A reason on the food or on one of its ingredients counts; `notSure` does not.
 */
export function reviewTelemetrySummary(
  outcomes: readonly FoodOutcome[],
  difficulties: Readonly<Record<string, readonly DifficultyTag[]>>,
) {
  const summary = {
    eaten_count: 0, tasted_count: 0, untouched_count: 0, unclear_count: 0,
    not_eaten_count: 0, not_eaten_with_reason: 0, reason_count: 0,
  };
  for (const food of outcomes) {
    const outcome = food.decision.confirmed;
    if (!outcome) continue;
    summary[`${outcome}_count`] += 1;
    const tags = [food.foodId, ...food.ingredients.map((ingredient) => ingredient.id)]
      .flatMap((id) => difficulties[id] ?? []);
    summary.reason_count += tags.length;
    if (outcome === 'eaten') continue;
    summary.not_eaten_count += 1;
    if (tags.some((tag) => tag.category !== 'notSure')) summary.not_eaten_with_reason += 1;
  }
  return summary;
}

/** Hours since an ISO time, to one decimal; undefined when it cannot be measured. */
export function hoursSince(iso: string | null | undefined, now: number): number | undefined {
  const from = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(from) || now < from) return undefined;
  return Math.round((now - from) / 360000) / 10;
}

/** Whether any food was answered at ingredient level, not only as a whole food. */
export function hasIngredientResults(outcomes: readonly FoodOutcome[]): TelemetryFlag {
  return flag(outcomes.some((food) => food.ingredients.some((ingredient) =>
    ingredient.selected === true || ingredient.decision.confirmed !== null)));
}

const routeGroup = /^\(.*\)$/;
const namedValue = /^[A-Za-z][A-Za-z-]{0,29}$/;
const namedParams: Readonly<Record<string, string>> = { '[step]': 'step', '[name]': 'name' };

/**
 * A screen name built from route segments. Record ids stay as `[mealId]`-style
 * placeholders; only the fixed `step` and `name` route values are filled in.
 */
export function telemetryScreenName(
  segments: readonly string[],
  params: Readonly<Record<string, unknown>>,
): string {
  const parts = segments.filter((segment) => !routeGroup.test(segment)).map((segment) => {
    const key = namedParams[segment];
    const value = key ? params[key] : undefined;
    return typeof value === 'string' && namedValue.test(value) ? value : segment;
  });
  return parts.join('/') || 'index';
}
