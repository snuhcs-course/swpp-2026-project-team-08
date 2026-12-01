// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
// Changed: 홈 공통 카드와 MealDetail 기반 식후 리뷰·추천 대기 목록 표시
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 식사 기록 옆 홈 추천 버튼 및 안내 표시
// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 체크인·식후 리뷰의 기기 저장 기록을 한 구역의 수동 제출 카드로 표시

import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { AppButton } from '../../../components/AppButton';
import { HomeActionCard } from '../../../components/HomeActionCard';
import { HomeAssetIcon } from '../../../components/HomeAssetIcon';
import type { Meal, MealDraft } from '../../../types/meal';
import type { MealDetail } from '../../../types/mealRecord';
import type { ChildProfile, Language } from '../../../types/profile';
import { colors } from '../../../util/colors';
import { copyFor } from '../../../util/strings';
import { displayDate } from '../../../util/date';
import { HomeCalendarView } from './HomeCalendarView';
import { homeStyles as styles } from './homeStyles';

export type HomeViewProps = {
  draft: MealDraft | null;
  draftLoading: boolean;
  draftError: boolean;
  onReviewDraft: () => void;
  profile: ChildProfile;
  language: Language;
  now: Date;
  data: { loggedDates: Set<string>; suggestions: { id: string; title: string; description: string }[] } | null;
  meals: Meal[];
  pendingMeals: MealDetail[];
  deviceReviews: MealDetail[];
  deviceReviewsError: boolean;
  deviceMeals: Meal[];
  deviceMealsError: boolean;
  onDeviceMeal: (id: string) => void;
  suggestionDisabled: boolean;
  suggestionRequirement: string | null;
  onGetSuggestion: () => void;
  loading: boolean;
  error: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onLogMeal: () => void;
  onReviewMeal: (mealId: string) => void;
  onSavedSuggestions: () => void;
  onMealHistory: (date?: string) => void;
  onTrySuggestion: (id: string) => void;
  suggestionText: Record<string, { title: string; description: string }>;
};
export function HomeView(p: HomeViewProps) {
  const s = copyFor(p.language);
  const h = s.home;
  const name = p.profile.childName.trim();
  const caregiverName = p.profile.caregiverName.trim();
  const locale = p.language === 'ko' ? 'ko-KR' : 'en-GB';
  const day = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(p.now);
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(p.now);
  const greeting = (p.now.getHours() < 12 ? h.greetingMorning : p.now.getHours() < 18 ? h.greetingAfternoon : h.greetingEvening)(caregiverName);
  const fresh = !p.loading && !p.error && !p.meals.length && !p.draft
    && !p.data?.suggestions.length && !p.deviceMeals.length && !p.deviceReviews.length;
  const logLabel = p.draftLoading ? s.common.loading : p.meals.length ? h.logNewMeal : h.logMeal;
  // 기기에 저장한 체크인과 리뷰는 같은 모양의 카드로 보여 주고 제출 동작만 다르다.
  const deviceSavedCard = (
    key: string, meal: Pick<MealDetail, 'mealType' | 'mealDate'> & { foods: readonly { name: string }[] },
    actionLabel: string, onPress: () => void,
  ) => <HomeActionCard key={key}
    title={`${name} · ${s.mealCheckin.types[meal.mealType]}`}
    description={`${displayDate(meal.mealDate, p.language, true)} · ${meal.foods.map(food => food.name).join(', ')}`}
    actionLabel={actionLabel}
    onPress={onPress} />;
  const idea = p.data?.suggestions[0];
  return <View style={styles.root}>
    <ScrollView contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={p.refreshing} onRefresh={p.onRefresh} tintColor={colors.homePrimary} />}>
      <View style={styles.greeting}>
        <View style={styles.greetingCopy}>
          <Text style={styles.date}>{`${day} · ${date}`.toLocaleUpperCase(locale)}</Text>
          <Text style={styles.greetingTitle}>{greeting}</Text>
        </View>
        <View style={styles.avatar}><Text style={styles.avatarText}>{name.charAt(0).toLocaleUpperCase(locale)}</Text></View>
      </View>
      <View style={styles.content}>
        <View style={styles.quickActions}>
          <Pressable accessibilityRole="button" accessibilityLabel={logLabel}
            disabled={p.draftLoading || p.draftError} onPress={p.onLogMeal}
            style={[styles.actionCard, styles.logCard]}>
            <HomeAssetIcon name="logTile" />
            <Text style={styles.actionTitle}>{logLabel}</Text>
            <Text style={styles.actionBody}>{h.logDescription}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={h.getSuggestion}
            disabled={p.suggestionDisabled} accessibilityState={{ disabled: p.suggestionDisabled }}
            onPress={p.onGetSuggestion} style={[styles.actionCard, styles.getSuggestionCard]}>
            <HomeAssetIcon name="suggestionTile" />
            <Text style={styles.actionTitle}>{h.getSuggestion}</Text>
            <Text style={styles.actionBody}>{h.suggestionDescription}</Text>
          </Pressable>
        </View>
        {p.suggestionRequirement && <Text accessibilityRole="alert" style={styles.stateText}>{p.suggestionRequirement}</Text>}
        {p.draftError && <View style={styles.state}><Text style={styles.stateText}>{s.mealCheckin.loadFailed}</Text><AppButton secondary label={s.common.retry} onPress={p.onRefresh} /></View>}
        {p.loading && <View style={styles.state}><ActivityIndicator color={colors.homePrimary} /><Text style={styles.stateText}>{s.common.loading}</Text></View>}
        {p.error && <View style={styles.state}><Text accessibilityRole="alert" style={styles.stateText}>{h.refreshFailed}</Text><AppButton secondary label={s.common.retry} onPress={p.onRefresh} /></View>}
        {p.deviceMealsError && <View style={styles.state}>
          <Text accessibilityRole="alert" style={styles.stateText}>{s.mealCheckin.loadFailed}</Text>
          <AppButton secondary label={s.common.retry} onPress={p.onRefresh} />
        </View>}
        {p.deviceReviewsError && <View style={styles.state}>
          <Text accessibilityRole="alert" style={styles.stateText}>{s.afterMealReview.loadFailed}</Text>
          <AppButton secondary label={s.common.retry} onPress={p.onRefresh} />
        </View>}
        {(p.deviceMeals.length > 0 || p.deviceReviews.length > 0) && <View style={styles.section}>
          <Text style={styles.sectionTitle}>{s.mealCheckin.deviceSaved}</Text>
          {p.deviceMeals.map(meal => deviceSavedCard(
            `checkin:${meal.id}`, meal, s.mealCheckin.submitDeviceMeal, () => p.onDeviceMeal(meal.id)))}
          {p.deviceReviews.map(meal => deviceSavedCard(
            `review:${meal.id}`, meal, s.afterMealReview.submitDeviceReview, () => p.onReviewMeal(meal.id)))}
        </View>}
        {p.pendingMeals.length > 0 && <View style={[styles.section, { marginBottom: -6 }]}>
          <Text style={styles.sectionTitle}>{h.afterMealTitle}</Text>
          {p.pendingMeals.map(meal => <HomeActionCard key={meal.id}
            title={`${name} · ${s.mealCheckin.types[meal.mealType]}`}
            description={`${displayDate(meal.mealDate, p.language, true)} · ${s.mealCheckin.draftFoodCount(meal.foods.length)}`}
            actionLabel={h.awaitingReview}
            actionIcon={<HomeAssetIcon name="review" />}
            accessibilityLabel={`${name} · ${s.mealCheckin.types[meal.mealType]} · ${displayDate(meal.mealDate, p.language, true)} · ${h.awaitingReview}`}
            onPress={() => p.onReviewMeal(meal.id)}
          />)}
        </View>}
        {fresh && <>
          <HomeCalendarView language={p.language} now={p.now} meals={p.meals} onDate={p.onMealHistory} />
          <Pressable accessibilityRole="button" onPress={p.onLogMeal} style={[styles.sectionAction, { marginTop: -8 }]}><Text style={styles.sectionActionText}>{h.logAMeal}</Text><HomeAssetIcon name="chevron" /></Pressable>
        </>}
        {!p.loading && !p.error && <View style={[styles.section, { gap: 10 }]}>
          <Text style={styles.sectionTitle}>{fresh ? h.savedEmptyTitle : h.savedTitle}</Text>
          <View style={styles.suggestionCard}>
          {idea ? (
            <Pressable accessibilityRole="button" onPress={() => p.onTrySuggestion(idea.id)} style={styles.ideaRow}>
              <HomeAssetIcon name="suggestion" />
              <View style={styles.ideaCopy}>
                <Text style={styles.ideaTitle}>
                  {p.suggestionText[idea.id]?.title ?? idea.title}
                </Text>
                <Text style={styles.mealMeta}>
                  {h.savedHint}
                </Text>
              </View>
            </Pressable>
          ) : (
            <Text style={styles.ideaTitle}>
              {h.noRecommendations}
            </Text>
        )}
            <Pressable accessibilityRole="button" onPress={idea ? p.onSavedSuggestions : () => p.onMealHistory()} style={styles.sectionAction}>
              <Text style={styles.sectionActionText}>{idea ? h.viewSaved : h.viewHistory}</Text><HomeAssetIcon name="chevron" />
            </Pressable>
          </View>
        </View>}
      </View>
    </ScrollView>
  </View>;
}
