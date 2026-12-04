// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 홈 자동 조회의 실패 Alert 제외 옵션 전달

import type { MealDetail } from '../../types/mealRecord';
import { toMealDetail } from '../dto/mealDto';
import { apiRequest, type RequestFailureOptions } from '../network/apiClient';

export async function listMealDetails(signal?: AbortSignal, options?: RequestFailureOptions): Promise<MealDetail[]> {
  const response = await apiRequest<unknown>('/api/v1/meals', { signal }, options);
  if (!Array.isArray(response)) throw new Error('Invalid meal list');
  return response.map(toMealDetail);
}

export async function getMealDetail(mealId: string, signal?: AbortSignal): Promise<MealDetail> {
  return toMealDetail(await apiRequest<unknown>(`/api/v1/meals/${encodeURIComponent(mealId)}`, { signal }));
}
