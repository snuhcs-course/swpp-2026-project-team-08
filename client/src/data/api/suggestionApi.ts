// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 음식 단위 추천 대상과 대문자 조회 필터로 변경

// AI-generated with GPT-6, 2026-11-09, reviewed by Haechan Jung
// Changed: 음식별 추가 추천 요청과 결과 검증
// AI-generated with GPT-6, 2026-11-18, reviewed by Haechan Jung
// Changed: 추천 결정 취소와 저장 목록 제거 API 분리
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 홈 추천 생성·재생성, 남은 재생성 횟수 확인 및 추천 결정 요청
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 재생성 ID·한도 없이 추천 한 장을 생성하고 LLM 생성 시간에 맞춘 대기 시간 적용
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 추천 생성 요청별 실패 안내 옵션 전달
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 세 장 묶음 생성 요청 추가
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Combine batch suggestions with offline request handling

import type { DismissReason, Suggestion } from '../../types/suggestionRecord';
import { toSuggestion, toSuggestionDecision } from '../dto/suggestionDto';
import { apiRequest, type RequestFailureOptions } from '../network/apiClient';

// 서버는 추천 생성(LLM 호출과 가드레일 판정)을 최대 60초 기다린다. 응답 전달 여유를 더한다.
const GENERATION_TIMEOUT_MS = 70_000;

/** 추천 화면에 처음 들어올 때 한 번에 받는 추천 묶음의 장수. */
export const SUGGESTION_BATCH_SIZE = 3;

function generatedCard(value: unknown, userId: string): Suggestion {
  const item = toSuggestion(value);
  if (item.userId !== userId || item.status !== 'pending') {
    throw new Error('Mismatched generated suggestion');
  }
  if (!item.whatToTry.trim() || !item.whyThisMayHelp.trim() || !item.preparationMethod?.trim()
    || !item.ingredients.length || item.ingredients.some(name => !name.trim())) {
    throw new Error('Incomplete generated suggestion');
  }
  return item;
}

export async function generateSuggestion(userId: string, options?: RequestFailureOptions): Promise<Suggestion> {
  return generatedCard(await apiRequest<unknown>('/api/v1/suggestions', {
    method: 'POST', signal: AbortSignal.timeout(GENERATION_TIMEOUT_MS),
  }, options), userId);
}

/** 서로 다른 추천 세 장을 한 번에 받는다. 한 장이라도 온전하지 않으면 묶음 전체를 쓰지 않는다. */
export async function generateSuggestionBatch(userId: string, options?: RequestFailureOptions): Promise<Suggestion[]> {
  const value = await apiRequest<unknown>('/api/v1/suggestions/batch', {
    method: 'POST', signal: AbortSignal.timeout(GENERATION_TIMEOUT_MS),
  }, options);
  if (!Array.isArray(value) || value.length !== SUGGESTION_BATCH_SIZE) {
    throw new Error('Unexpected suggestion batch');
  }
  const items = value.map(item => generatedCard(item, userId));
  if (new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('Duplicate suggestion in batch');
  }
  return items;
}

export async function decideSuggestion(
  userId: string, suggestionId: string, status: 'saved' | 'dismissed',
  reasons: DismissReason[] = [],
): Promise<Suggestion> {
  const item = toSuggestion(await apiRequest<unknown>(
    `/api/v1/suggestions/${encodeURIComponent(suggestionId)}/decision`,
    { method: 'PUT', body: JSON.stringify(toSuggestionDecision(status, reasons)) },
  ));
  if (item.userId !== userId || item.id !== suggestionId || item.status !== status) {
    throw new Error('Mismatched suggestion');
  }
  return item;
}

export async function undoSuggestion(
  userId: string, suggestionId: string,
): Promise<Suggestion> {
  const item = toSuggestion(await apiRequest<unknown>(
    `/api/v1/suggestions/${encodeURIComponent(suggestionId)}/decision`, { method: 'DELETE' },
  ));
  if (item.userId !== userId || item.id !== suggestionId || item.status !== 'pending') {
    throw new Error('Mismatched suggestion undo');
  }
  return item;
}

export async function removeSavedSuggestion(suggestionId: string): Promise<void> {
  await apiRequest<void>(
    `/api/v1/suggestions/${encodeURIComponent(suggestionId)}/saved`, { method: 'DELETE' },
  );
}
