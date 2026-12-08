// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Telemetry 매개변수를 계산하는 순수 규칙
// AI-generated with Claude Fable 5.2, 2026-12-01, reviewed by Luna Kim
// Changed: 요청 실패 원인을 분류하는 규칙 추가
// AI-generated with Claude Fable 5.2, 2026-12-08, reviewed by Luna Kim
// Changed: 응답 시간 이벤트에 쓰는 요청 경로 이름 규칙 추가
// AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
// Changed: 연결 실패를 network로, 쓸 수 없는 성공 응답을 bad_response로 분류

import type { DifficultyTag, FoodOutcome } from '../types/afterMealReview';
import type { FoodItem } from '../types/meal';
import type { TelemetryFailureReason, TelemetryFlag } from '../types/telemetry';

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

const serverCode = /^[A-Z0-9_]{1,40}$/;
const fixedPathPart = /^(?:[a-z][a-z-]*|v\d+)$/;

/**
 * Names a request path for reporting. The query string is dropped and every part
 * that is not a fixed word, such as a meal or suggestion ID, becomes `:id`.
 */
export function apiEndpointName(path: string): string {
  const parts = path.split(/[?#]/)[0].split('/').filter(Boolean);
  const name = `/${parts.map((part) => (fixedPathPart.test(part) ? part : ':id')).join('/')}`;
  return name.slice(0, 100);
}

const isSuccessStatus = (status: number) => status >= 200 && status < 300;

/**
 * Sorts a failed request into a fixed reason. Error messages are never reported;
 * a server error code is kept only when it looks like a fixed code.
 * Errors are matched by shape because shared rules do not import the API client.
 */
export function requestFailureDetails(error: unknown): {
  reason: TelemetryFailureReason;
  status?: number;
  error_code?: string;
} {
  if (!error || typeof error !== 'object') return { reason: 'unknown' };
  const { name, message, status, errorCode } = error as Record<string, unknown>;
  if (typeof status === 'number' && typeof errorCode === 'string') {
    // A success status means the server answered, but its body could not be used.
    if (isSuccessStatus(status)) return { reason: 'bad_response' };
    return {
      reason: 'server', status, error_code: serverCode.test(errorCode) ? errorCode : 'OTHER',
    };
  }
  if (name === 'TimeoutError' || name === 'AbortError') return { reason: 'timeout' };
  // The API client reports a request that lost its connection before a response as this.
  if (name === 'ConnectionError') return { reason: 'network' };
  if (name === 'TypeError' && typeof message === 'string' && /network/i.test(message)) {
    return { reason: 'network' };
  }
  if (error instanceof Error) return { reason: 'bad_response' };
  return { reason: 'unknown' };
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
