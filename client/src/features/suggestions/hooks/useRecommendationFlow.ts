// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
// Changed: Auto-generate food cards and reuse existing cards when targets change
// Changed: Automatically generate missing food cards for meals with one to three foods
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 추천 대상을 음식 단위로 비교
// AI-generated with Claude Sonnet 5.5, 2026-11-03, reviewed by Jaemin Kim
// Changed: 자동 생성 로직을 음식 단위 추천 위에 반영
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: Eaten 대상의 어려움·추천 제외 및 빈 단계 건너뛰기

// AI-generated with GPT-6, 2026-11-09, reviewed by Haechan Jung
// Changed: 거절 직후 추가 생성 선택 단계와 실패 복구
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 홈 추천 생성·재생성과 식사에 연결한 카드의 되돌리기 제한
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 재생성 요청 ID와 일일 한도 없이 추천을 한 장씩 생성·재생성
// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: 추천 요청·표시·실패·저장·거절·되돌리기 Telemetry 기록
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 진입 자동 안내 제외와 생성·결정 연결 실패 구분

import { useCallback, useEffect, useRef, useState } from 'react';
import { logTelemetryEvent } from '../../../data/device/telemetry';
import { useCurrentSuggestion, useSuggestionActions } from '../../../data/queries/suggestionQueries';
import { isConnectionError, type RequestFailureOptions } from '../../../data/network/apiClient';
import type { DismissReason, Suggestion } from '../../../types/suggestionRecord';

export function useRecommendationFlow(userId: string) {
  const { generate, decide, undo } = useSuggestionActions(userId);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const current = useCurrentSuggestion(userId, currentId);
  // 마지막 생성 요청이 결정한 카드 다음의 새 추천(재생성)이었는지. 첫 생성 실패와 구분한다.
  const [regenerationRequested, setRegenerationRequested] = useState(false);
  const inFlight = useRef(false);
  const telemetryRequestedAt = useRef<number | null>(null);
  const telemetryShown = useRef(new Set<string>());
  const { mutate: generateOne } = generate;

  const request = useCallback((regeneration: boolean, options?: RequestFailureOptions) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRegenerationRequested(regeneration);
    telemetryRequestedAt.current = Date.now();
    logTelemetryEvent('suggestion_request', { source: regeneration ? 'regenerate' : 'recommendation' });
    generateOne(options, {
      onSuccess: suggestion => { setCurrentId(suggestion.id); },
      onError: () => {
        const startedAt = telemetryRequestedAt.current;
        telemetryRequestedAt.current = null;
        logTelemetryEvent('suggestion_fail', {
          error_type: regeneration ? 'regeneration' : 'generation',
          wait_ms: startedAt === null ? 0 : Date.now() - startedAt,
        });
      },
      onSettled: () => { inFlight.current = false; },
    });
  }, [generateOne]);
  useEffect(() => { request(false, { notifyFailure: false }); }, [request]);
  const shownId = current?.id;
  useEffect(() => {
    if (!shownId || telemetryShown.current.has(shownId)) return;
    telemetryShown.current.add(shownId);
    const startedAt = telemetryRequestedAt.current;
    telemetryRequestedAt.current = null;
    logTelemetryEvent('suggestion_show', {
      suggestion_id: shownId,
      wait_ms: startedAt === null ? undefined : Date.now() - startedAt,
    });
  }, [shownId]);

  const regenerating = generate.isPending && regenerationRequested;
  const regenerationFailed = generate.isError && regenerationRequested;
  const regenerate = () => {
    if (!current || current.status === 'pending' || inFlight.current) return;
    undo.reset();
    request(true);
  };

  const changeDecision = (
    status: 'saved' | 'dismissed' | 'pending',
    reasons: DismissReason[] = [],
    onSuccess?: (item: Suggestion) => void,
  ) => {
    if (!current || current.status === 'tried' || current.status === status || inFlight.current) return;
    inFlight.current = true;
    const callbacks = {
      onSuccess: (item: Suggestion) => {
        if (status === 'saved') {
          // Only Use now passes a follow-up step; the Save buttons pass none.
          logTelemetryEvent('suggestion_save', {
            suggestion_id: item.id, action: onSuccess ? 'use_now' : 'save',
          });
        } else if (status === 'dismissed') {
          logTelemetryEvent('suggestion_dismiss', {
            suggestion_id: item.id, reasons: reasons.join(','), reason_count: reasons.length,
          });
        } else logTelemetryEvent('suggestion_undo', { suggestion_id: item.id });
        generate.reset();
        onSuccess?.(item);
      },
      onSettled: () => { inFlight.current = false; },
    };
    if (status === 'pending') undo.mutate(current.id, callbacks);
    else decide.mutate({ id: current.id, status, reasons }, callbacks);
  };

  return {
    current, request: () => request(false), regenerate, changeDecision,
    generationFailed: generate.isError && !regenerationRequested,
    connectionFailed: isConnectionError(generate.error),
    regenerating, regenerationFailed,
    busy: decide.isPending || undo.isPending || regenerating,
    decisionFailed: (decide.isError && !isConnectionError(decide.error))
      || (undo.isError && !isConnectionError(undo.error)),
  };
}
