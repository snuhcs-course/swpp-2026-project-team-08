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
// AI-generated with Claude Fable 5.2, 2026-12-01, reviewed by Luna Kim
// Changed: 추천 생성 실패 원인 Telemetry 기록
// AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
// Changed: 추천 세 장을 자리별로 결정·재생성하는 흐름으로 변경
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Combine batch suggestions with offline request handling

import { useCallback, useEffect, useRef, useState } from 'react';
import { SUGGESTION_BATCH_SIZE } from '../../../data/api/suggestionApi';
import { logTelemetryEvent } from '../../../data/device/telemetry';
import { isConnectionError, type RequestFailureOptions } from '../../../data/network/apiClient';
import { requestFailureDetails } from '../../../rules/telemetry';
import { useSuggestionActions, useSuggestionCards } from '../../../data/queries/suggestionQueries';
import type { DismissReason, Suggestion } from '../../../types/suggestionRecord';

type SlotWork = 'decision' | 'regeneration' | null;

/** 스택의 한 자리. 카드는 결정된 뒤에도 그 자리에 남고, 재생성하면 같은 자리의 카드만 바뀐다. */
export type RecommendationSlot = {
  card: Suggestion | null;
  /** 이 자리의 저장·제외·되돌리기 요청이 진행 중이다. */
  deciding: boolean;
  decisionFailed: boolean;
  regenerating: boolean;
  regenerationFailed: boolean;
};

const emptySlots = <T,>(value: T): T[] => Array.from({ length: SUGGESTION_BATCH_SIZE }, () => value);

export function useRecommendationFlow(userId: string) {
  const { generate, generateBatch, decide, undo } = useSuggestionActions(userId);
  const [ids, setIds] = useState<(string | null)[]>(() => emptySlots(null));
  const [working, setWorking] = useState<SlotWork[]>(() => emptySlots(null));
  const [failed, setFailed] = useState<SlotWork[]>(() => emptySlots(null));
  const cards = useSuggestionCards(userId, ids);
  // 상태 갱신 전의 연속 호출도 막도록 진행 중인 자리를 ref 로도 기억한다.
  const batchInFlight = useRef(false);
  const slotInFlight = useRef<boolean[]>(emptySlots(false));
  // 카드별 생성 대기 시간과 표시 기록 여부.
  const generationMs = useRef(new Map<string, number>());
  const telemetryShown = useRef(new Set<string>());
  const { mutate: requestBatch } = generateBatch;

  const setSlot = (setter: typeof setWorking, slot: number, value: SlotWork) =>
    setter(current => current.map((item, index) => index === slot ? value : item));

  const request = useCallback((options?: RequestFailureOptions) => {
    if (batchInFlight.current) return;
    batchInFlight.current = true;
    const startedAt = Date.now();
    logTelemetryEvent('suggestion_request', { source: 'recommendation' });
    requestBatch(options, {
      onSuccess: items => {
        items.forEach(item => generationMs.current.set(item.id, Date.now() - startedAt));
        setIds(items.map(item => item.id));
      },
      onError: (error: unknown) => {
        logTelemetryEvent('suggestion_fail', {
          error_type: 'generation', wait_ms: Date.now() - startedAt, ...requestFailureDetails(error),
        });
      },
      onSettled: () => { batchInFlight.current = false; },
    });
  }, [requestBatch]);
  useEffect(() => { request({ notifyFailure: false }); }, [request]);

  /** 카드가 스택 맨 위에 처음 올라왔을 때 한 번만 표시를 기록한다. */
  const trackShown = useCallback((slot: number) => {
    const id = ids[slot];
    if (!id || telemetryShown.current.has(id)) return;
    telemetryShown.current.add(id);
    logTelemetryEvent('suggestion_show', { suggestion_id: id, wait_ms: generationMs.current.get(id) });
  }, [ids]);

  const begin = (slot: number, work: Exclude<SlotWork, null>) => {
    if (slotInFlight.current[slot]) return false;
    slotInFlight.current[slot] = true;
    setSlot(setWorking, slot, work);
    setSlot(setFailed, slot, null);
    return true;
  };
  const finish = (slot: number, failure: SlotWork) => {
    slotInFlight.current[slot] = false;
    setSlot(setWorking, slot, null);
    setSlot(setFailed, slot, failure);
  };

  /** 결정한 카드의 자리에 새 추천 한 장을 받는다. 다른 자리의 카드는 그대로 둔다. */
  const regenerate = (slot: number) => {
    const card = cards[slot];
    if (!card || card.status === 'pending' || !begin(slot, 'regeneration')) return;
    const startedAt = Date.now();
    logTelemetryEvent('suggestion_request', { source: 'regenerate' });
    generate.mutateAsync().then(item => {
      generationMs.current.set(item.id, Date.now() - startedAt);
      setIds(current => current.map((id, index) => index === slot ? item.id : id));
      finish(slot, null);
    }, (error: unknown) => {
      logTelemetryEvent('suggestion_fail', {
        error_type: 'regeneration', wait_ms: Date.now() - startedAt, ...requestFailureDetails(error),
      });
      finish(slot, 'regeneration');
    });
  };

  const changeDecision = (
    slot: number,
    status: 'saved' | 'dismissed' | 'pending',
    reasons: DismissReason[] = [],
    onSuccess?: (item: Suggestion) => void,
    onSettled?: () => void,
  ) => {
    const card = cards[slot];
    if (!card || card.status === 'tried' || card.status === status || !begin(slot, 'decision')) return;
    const requested = status === 'pending'
      ? undo.mutateAsync(card.id)
      : decide.mutateAsync({ id: card.id, status, reasons });
    requested.then(item => {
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
      finish(slot, null);
      onSuccess?.(item);
    }, (error: unknown) => finish(slot, isConnectionError(error) ? null : 'decision')).finally(() => onSettled?.());
  };

  const slots: RecommendationSlot[] = cards.map((card, slot) => ({
    card,
    deciding: working[slot] === 'decision',
    decisionFailed: failed[slot] === 'decision',
    regenerating: working[slot] === 'regeneration',
    regenerationFailed: failed[slot] === 'regeneration',
  }));

  return {
    slots,
    /** 묶음 세 장이 모두 도착했다. */
    ready: cards.every(card => card !== null),
    generationFailed: generateBatch.isError,
    connectionFailed: isConnectionError(generateBatch.error),
    request: () => request(), regenerate, changeDecision, trackShown,
    deciding: working.some(work => work === 'decision'),
  };
}
