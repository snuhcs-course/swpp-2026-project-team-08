// AI-generated with GPT-6, 2026-11-18, reviewed by Haechan Jung
// Changed: 저장 목록 제거 성공 전 상세 유지 및 중복 요청 차단
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 공통 추천 요청에서 저장 목록 제거
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 추천이 식사에 묶이지 않아 원본 식사 조회 제거
// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: 저장 추천 열기·제거·시도 시작 Telemetry 기록
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 저장 추천 목록·삭제 연결 실패 구분

import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { logTelemetryEvent } from '../../../data/device/telemetry';
import { useSavedSuggestionsForCheckin, useMealsForCheckin } from '../../../data/queries/checkinReferenceQueries';
import { useRemoveSavedSuggestion } from '../../../data/queries/suggestionQueries';
import { isConnectionError } from '../../../data/network/apiClient';

export function useSavedSuggestionsScreen(userId: string, initialId: string) {
  const saved = useSavedSuggestionsForCheckin(userId);
  const meals = useMealsForCheckin(userId);
  const [selectedId, selectId] = useState(initialId);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [removeSucceeded, setRemoveSucceeded] = useState(false);
  const removingRef = useRef(false);
  const selected = saved.data?.find((item) => item.id === selectedId) ?? null;
  const removal = useRemoveSavedSuggestion(userId);
  const refetchSaved = saved.refetch;
  const refetchMeals = meals.refetch;
  useFocusEffect(useCallback(() => {
    void refetchSaved();
    void refetchMeals();
  }, [refetchSaved, refetchMeals]));
  useEffect(() => {
    if (initialId) logTelemetryEvent('saved_suggestion_open', { suggestion_id: initialId });
  }, [initialId]);
  const linkedMeals = (meals.data ?? []).filter((meal) => meal.suggestionLinks.some((link) => link.suggestionId === selectedId));
  const setSelectedId = (id: string) => {
    if (removingRef.current) return false;
    selectId(id);
    if (id) logTelemetryEvent('saved_suggestion_open', { suggestion_id: id });
    setRemoveFailed(false);
    setRemoveSucceeded(false);
    return true;
  };
  const close = () => setSelectedId('');
  const remove = async () => {
    if (!selected || removingRef.current) return false;
    removingRef.current = true;
    const id = selected.id;
    setRemoveFailed(false);
    setRemoveSucceeded(false);
    try {
      await removal.mutateAsync(id);
      logTelemetryEvent('saved_suggestion_remove', { suggestion_id: id });
      selectId('');
      setRemoveSucceeded(true);
      return true;
    } catch {
      setRemoveFailed(true);
      return false;
    } finally {
      removingRef.current = false;
    }
  };
  return {
    saved, meals, selectedId, selected, linkedMeals, removeSucceeded,
    removeFailed: removeFailed && !isConnectionError(removal.error),
    connectionFailed: isConnectionError(saved.error),
    removing: removal.isPending, setSelectedId, close, remove,
    trackTryStart: (id: string) => logTelemetryEvent('try_start', { suggestion_id: id }),
  };
}
