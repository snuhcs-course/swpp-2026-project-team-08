// AI-generated with GPT-6, 2026-11-24, reviewed by Seoyeon Heo
// Changed: 식사 초안 삭제 및 실행 취소
// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with Grok 4.6, 2026-10-17, reviewed by Doyeon Kim
// Changed: 식사 기록 화면 디자인 개선
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// Changed: Coordinate native sheet dismissal with every history navigation action
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 식사 목록 연결 실패 상태 전달
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 음식 결과 필터 연결

import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfile } from '../../../providers/ProfileProvider';
import { colors } from '../../../util/colors';
import { copyFor } from '../../../util/strings';
import { useMealLog } from '../hooks/useMealLog';
import { useMealLogNavigation } from '../hooks/useMealLogNavigation';
import { mealDateParts, mealThumbnail } from '../rules';
import { MealLogView } from './MealLogView';

export function MealLogScreen() {
  const profile = useProfile();
  const { active, sheetRef, navigate } = useMealLogNavigation();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const log = useMealLog(profile.profile?.id ?? '', date);
  const deletion = log.deletion;
  const s = copyFor(profile.language);
  const locale = profile.language === 'ko' ? 'ko-KR' : 'en-US';
  const refresh = log.retry;
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  if (profile.status === 'loading') {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator color={colors.homePrimary} />
        <Text>{s.common.loading}</Text>
      </SafeAreaView>
    );
  }
  if (profile.status === 'error' || !profile.profile) return <Redirect href="/" />;

  const fromLabel = log.selectedDate
    ? s.mealLog.fromDate(mealDateParts(log.selectedDate, locale).monthDay)
    : s.mealLog.fromAll;
  const draft = log.draft;
  return (
    <MealLogView
      language={profile.language}
      year={log.year}
      month={log.month}
      selectedDate={log.selectedDate}
      counts={log.counts}
      search={log.search}
      fromLabel={fromLabel}
      unreviewedOnly={log.unreviewedOnly}
      outcomes={log.outcomes}
      records={log.meals.map((meal) => {
        const parts = mealDateParts(meal.mealDate, locale);
        return {
          id: meal.id,
          title: s.mealLog.cardTitle(s.mealCheckin.types[meal.mealType], parts.monthDay, parts.weekday),
          foods: meal.foods.map((food) => food.name).join(', ') || s.common.empty,
          photoUri: mealThumbnail(meal),
          awaiting: meal.review === null,
        };
      })}
      query={log.query}
      hasMeals={log.hasMeals}
      draftName={draft?.foods.find((food) => food.name.trim())?.name ?? null}
      draftMeta={draft
        ? (draft.mealType
          ? s.mealLog.draftMeta(
            mealDateParts(draft.mealDate, locale).monthDay,
            s.mealCheckin.types[draft.mealType],
          )
          : mealDateParts(draft.mealDate, locale).monthDay)
        : null}
      loading={log.loading}
      error={log.error}
      connectionFailed={log.connectionFailed}
      refreshing={log.refreshing}
      active={active}
      sheetRef={sheetRef}
      onBack={() => navigate(() => router.replace('/home'))}
      onRefresh={() => { void log.retry(); }}
      onPrevMonth={() => log.goMonth(-1)}
      onNextMonth={() => log.goMonth(1)}
      onMonthYear={log.setMonthYear}
      onToggleDate={log.toggleDate}
      onClearDate={log.clearDate}
      onSearch={log.setSearch}
      onSubmitSearch={log.submitSearch}
      onToggleUnreviewed={log.toggleUnreviewedOnly}
      onToggleOutcome={log.toggleOutcome}
      onClearOutcomes={log.clearOutcomes}
      draftRemoved={!!deletion.removed}
      draftDeleteError={deletion.error}
      onDeleteDraft={() => { if (draft) void deletion.remove(draft); }}
      onUndoDraft={() => { void deletion.undo(); }}
      onContinueDraft={() => navigate(() => {
        if (draft?.savedMealId) {
          router.push({ pathname: '/after-meal-review', params: { mealId: draft.savedMealId } });
          return;
        }
        router.push('/meal-checkin');
      })}
      onOpenMeal={(id) => navigate(() => router.push({ pathname: '/meal/[mealId]', params: { mealId: id } }))}
      onGoCheckin={() => navigate(() => router.push('/meal-checkin'))}
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.homeBackground,
  },
});
