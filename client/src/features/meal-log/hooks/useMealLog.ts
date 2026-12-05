// AI-generated with GPT-6, 2026-11-24, reviewed by Seoyeon Heo
// Changed: 식사 초안 삭제 및 실행 취소
// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with Grok 4.6, 2026-10-17, reviewed by Doyeon Kim
// Changed: 식사 기록 화면 디자인 개선
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: 오늘 기본값 및 1900년 1월부터 현재 월까지 이동 제한
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 식사 목록의 연결 실패와 서버 오류 구분
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 캘린더 기본값을 날짜 미선택으로 변경, 음식 결과 필터 상태 추가

import { useDeleteMealDraft } from '../../../data/queries/useDeleteMealDraft';
import { useCallback, useMemo, useState } from 'react';
import { localDate, validDate } from '../../../util/date';
import { useMealList } from '../../../data/queries/mealLogQueries';
import { useMealDraft } from '../../../data/queries/mealQueries';
import { isConnectionError } from '../../../data/network/apiClient';
import type { Outcome } from '../../../types/reviewRecord';
import { filterMealDetails, monthKey, shiftMonth, sortMealDetailsLatestFirst } from '../rules';

export function useMealLog(childId: string, initialDate?: string) {
  const validInitial = initialDate && validDate(initialDate) && initialDate <= localDate() ? initialDate : null;
  const now = validInitial ? new Date(`${validInitial}T12:00:00`) : new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(validInitial);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [unreviewedOnly, setUnreviewedOnly] = useState(false);
  const [outcomes, setOutcomes] = useState<readonly Outcome[]>([]);

  const monthValue = monthKey(year, month);
  const list = useMealList(childId, null);
  const draftQuery = useMealDraft(childId);
  const deletion = useDeleteMealDraft(childId);

  const counts = useMemo(() => {
    const next: Record<string, number> = {};
    for (const meal of list.data ?? []) {
      if (!meal.mealDate.startsWith(`${monthValue}-`)) continue;
      next[meal.mealDate] = (next[meal.mealDate] ?? 0) + 1;
    }
    return next;
  }, [list.data, monthValue]);
  const meals = useMemo(
    () => sortMealDetailsLatestFirst(filterMealDetails(
      (list.data ?? []).filter((meal) => !selectedDate || meal.mealDate === selectedDate),
      query,
      unreviewedOnly,
      outcomes,
    )),
    [list.data, query, selectedDate, unreviewedOnly, outcomes],
  );

  const refetchList = list.refetch;
  const refetchDraft = draftQuery.refetch;

  const goMonth = useCallback((delta: number) => {
    const next = shiftMonth(year, month, delta);
    const now = new Date();
    if (next.year < 1900 || next.year * 12 + next.month > now.getFullYear() * 12 + now.getMonth()) return;
    setYear(next.year);
    setMonth(next.month);
  }, [year, month, setYear, setMonth]);

  const setMonthYear = useCallback((nextYear: number, nextMonth: number) => {
    const now = new Date();
    if (nextYear < 1900 || nextYear * 12 + nextMonth > now.getFullYear() * 12 + now.getMonth()) return;
    setYear(nextYear);
    setMonth(nextMonth);
  }, [setYear, setMonth]);

  const toggleDate = useCallback((value: string) => {
    if (!validDate(value) || value > localDate()) return;
    setSelectedDate((current) => {
      if (current === value) return null;
      const [nextYear, nextMonth] = value.split('-').map(Number);
      setYear(nextYear);
      setMonth(nextMonth - 1);
      return value;
    });
  }, [setYear, setMonth]);

  // 결과 필터는 리뷰한 식사만, 리뷰 전 필터는 리뷰하지 않은 식사만 남기므로 둘을 함께 켜지 않는다.
  const toggleOutcome = useCallback((value: Outcome) => {
    setUnreviewedOnly(false);
    setOutcomes((current) => current.includes(value)
      ? current.filter((item) => item !== value) : [...current, value]);
  }, []);
  const toggleUnreviewedOnly = useCallback(() => {
    setOutcomes([]);
    setUnreviewedOnly((value) => !value);
  }, []);

  const setSearchValue = useCallback((value: string) => {
    setSearch(value);
    if (!value.trim()) setQuery('');
  }, []);

  const refresh = useCallback(
    () => Promise.all([refetchList(), refetchDraft()]),
    [refetchList, refetchDraft],
  );

  return {
    deletion,
    year,
    month,
    selectedDate,
    search,
    query,
    setSearch: setSearchValue,
    submitSearch: () => setQuery(search.trim()),
    unreviewedOnly,
    toggleUnreviewedOnly,
    outcomes,
    toggleOutcome,
    clearOutcomes: () => setOutcomes([]),
    counts,
    meals,
    hasMeals: (list.data ?? []).length > 0,
    draft: draftQuery.data?.step !== 'complete' ? (draftQuery.data ?? null) : null,
    loading: list.isPending && !list.data,
    error: list.isError,
    connectionFailed: isConnectionError(list.error),
    refreshing: list.isFetching && !list.isPending,
    goMonth,
    setMonthYear,
    toggleDate,
    clearDate: () => setSelectedDate(null),
    retry: refresh,
  };
}
