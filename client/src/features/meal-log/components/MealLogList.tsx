// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// Changed: Measured sheet filters with minimum-height mode and no refresh gestures
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: 내비게이션 오버레이 아래 목록 여백 확보
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 식사 목록 연결 실패에 공통 안내와 재시도 표시
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 검색창 접근성 이름 분리, 음식 결과 필터 버튼과 펼침 패널 추가

import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../../components/AppButton';
import { ConnectionErrorView } from '../../../components/ConnectionErrorView';
import { bottomNavigationHeight } from '../../../components/BottomNavigation';
import type { Language } from '../../../types/profile';
import type { Outcome } from '../../../types/reviewRecord';
import { colors } from '../../../util/colors';
import { copyFor } from '../../../util/strings';
import type { MealLogRow } from '../screens/MealLogView';
import { styles } from '../screens/mealLogStyles';
import { OutcomeFilterPanel } from './OutcomeFilterPanel';

type Props = {
  language: Language;
  minimum: boolean;
  onFiltersLayout: (height: number) => void;
  records: MealLogRow[];
  search: string;
  fromLabel: string;
  unreviewedOnly: boolean;
  onSearch: (value: string) => void;
  onSubmitSearch: () => void;
  onToggleUnreviewed: () => void;
  outcomes: readonly Outcome[];
  onToggleOutcome: (outcome: Outcome) => void;
  onClearOutcomes: () => void;
  query: string;
  hasMeals: boolean;
  loading: boolean;
  error: boolean;
  connectionFailed: boolean;
  onRefresh: () => void;
  onOpenMeal: (id: string) => void;
  onGoCheckin: () => void;
};

export function MealLogList(p: Props) {
  const insets = useSafeAreaInsets();
  const s = copyFor(p.language);
  const m = s.mealLog;
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const searching = !!p.query.trim();
  const filtering = searching || p.outcomes.length > 0;
  const emptyFiltered = filtering && !p.records.length;
  const emptyFirst = !p.hasMeals && !filtering;

  return (
    <ScrollView
      testID="meal-history-list"
      style={styles.root}
      contentContainerStyle={[styles.sheetContent, Platform.OS === 'ios' && {
        paddingBottom: styles.sheetContent.paddingBottom
          + bottomNavigationHeight(insets.bottom) - insets.bottom,
      }]}
      contentInsetAdjustmentBehavior="automatic"
      stickyHeaderIndices={[0]}
      scrollEnabled={!p.minimum}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.sheetFilters}>
        <View onLayout={event => p.onFiltersLayout(event.nativeEvent.layout.height)}>
          <View style={[styles.search, searchFocused && styles.searchFocused]}>
            <TextInput
              value={p.search}
              onChangeText={p.onSearch}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onSubmitEditing={p.onSubmitSearch}
              placeholder={m.searchPlaceholder}
              placeholderTextColor={colors.homeMuted}
              accessibilityLabel={m.searchLabel}
              style={styles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            <Pressable accessibilityRole="button" accessibilityLabel={m.searchLabel} onPress={p.onSubmitSearch} hitSlop={8}>
              <Feather name="search" size={16} color={colors.homeMuted} />
            </Pressable>
          </View>
          <View style={styles.filterRow}>
            <Text style={styles.fromLabel}>{p.fromLabel}</Text>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: p.unreviewedOnly }}
              onPress={p.onToggleUnreviewed}
              style={styles.filter}
            >
              <View style={[styles.checkbox, p.unreviewedOnly && styles.checkboxOn]}>
                {p.unreviewedOnly ? <Feather name="check" size={12} color={colors.surface} /> : null}
              </View>
              <Text style={styles.filterLabel}>{m.unreviewedOnly}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={m.outcomeFilter}
              accessibilityState={{ expanded: filterOpen }}
              onPress={() => setFilterOpen((open) => !open)}
              hitSlop={6}
              style={[styles.outcomeFilterButton, (filterOpen || p.outcomes.length > 0) && styles.outcomeFilterButtonOn]}
            >
              <Feather name="sliders" size={14}
                color={filterOpen || p.outcomes.length > 0 ? colors.homePrimary : colors.homeMuted} />
              {p.outcomes.length ? (
                <View style={styles.outcomeFilterBadge}>
                  <Text style={styles.outcomeFilterCount}>{p.outcomes.length}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
          {filterOpen ? (
            <OutcomeFilterPanel language={p.language} outcomes={p.outcomes}
              onToggle={p.onToggleOutcome} onClear={p.onClearOutcomes} />
          ) : null}
        </View>
        {!p.minimum && filtering ? <Text style={styles.resultCount}>{m.mealCount(p.records.length)}</Text> : null}
      </View>
      {p.minimum ? null : p.loading ? (
        <View style={styles.state}>
          <ActivityIndicator color={colors.homePrimary} />
          <Text style={styles.stateText}>{s.common.loading}</Text>
        </View>
      ) : p.connectionFailed ? (
        <ConnectionErrorView language={p.language} onRetry={p.onRefresh} />
      ) : p.error ? (
        <View style={styles.state}>
          <Text style={styles.stateText}>{m.loadFailed}</Text>
          <AppButton label={s.common.retry} onPress={p.onRefresh} />
        </View>
      ) : p.records.length ? (
        p.records.map((row) => (
          <Pressable
            key={row.id}
            accessibilityRole="button"
            onPress={() => p.onOpenMeal(row.id)}
            style={styles.record}
          >
            <View style={styles.thumb}>
              {row.photoUri
                ? <Image source={{ uri: row.photoUri }} style={styles.photo} contentFit="cover" />
                : <Feather name="image" size={20} color={colors.homeMuted} />}
            </View>
            <View style={styles.recordCopy}>
              <View style={styles.recordTitleRow}>
                <Text style={styles.recordTitle} numberOfLines={1}>{row.title}</Text>
                <View style={[styles.badge, row.awaiting ? styles.awaiting : styles.reviewed]}>
                  <Text style={row.awaiting ? styles.awaitingText : styles.reviewedText}>
                    {row.awaiting ? m.awaitingReview : m.reviewed}
                  </Text>
                </View>
              </View>
              <Text style={styles.recordFoods} numberOfLines={2}>{row.foods}</Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.homeMuted} />
          </Pressable>
        ))
      ) : (
        <View style={styles.empty}>
          {emptyFirst ? <Feather name="calendar" size={28} color={colors.homeMuted} /> : null}
          <Text style={styles.emptyTitle}>{emptyFiltered ? m.noMatchingTitle : m.emptyTitle}</Text>
          <Text style={styles.emptyBody}>
            {!emptyFiltered ? m.emptyBody
              : searching ? m.noMatchingBody(p.query.trim()) : m.noMatchingOutcomeBody}
          </Text>
          {emptyFirst ? (
            <Pressable accessibilityRole="button" onPress={p.onGoCheckin} style={styles.checkinButton}>
              <Text style={styles.checkinLabel}>{m.goToCheckin}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}
