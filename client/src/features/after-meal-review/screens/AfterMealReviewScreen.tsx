// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
// Changed: 식후 검토 디자인·제스처 및 재료별 어려움 입력 연결
// AI-generated with GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 사진 확인 화면에 현재 식후 사진의 표시 오류 전달
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 식후 검토 완료 화면에서 저장한 추천 목록으로 이동
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 리뷰 기기 저장 확인·수동 제출 진입과 연결 안내

import { Redirect, router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MealFlowButton } from '../../../components/MealFlowButton';
import { MealTextButton } from '../../../components/MealTextButton';
import { ConnectionErrorView } from '../../../components/ConnectionErrorView';
import { useProfile } from '../../../providers/ProfileProvider';
import { colors } from '../../../util/colors';
import { copyFor } from '../../../util/strings';
import { useAfterMealReview } from '../hooks/useAfterMealReview';
import { canAddDifficulty, difficultyTargets, difficultyNeedsNote, difficultyOptions, textureQuestions } from '../rules';
import { AfterMealReviewView } from './AfterMealReviewView';
import { useDeviceReview } from '../hooks/useDeviceReview';
import { DeviceReviewScreen } from './DeviceReviewScreen';
import type { Language } from '../../../types/profile';

export function AfterMealReviewScreen({ mealId }: { mealId?: string }) {
  const { profile, language, status } = useProfile();
  if (status === 'loading') return (
    <SafeAreaView style={styles.center}><ActivityIndicator color={colors.homePrimary} /></SafeAreaView>
  );
  if (!profile) return <Redirect href="/" />;
  return <ReviewEntry key={`${profile.id}:${mealId}`} childId={profile.id} mealId={mealId ?? ''} language={language} />;
}

function ReviewEntry({ childId, mealId, language }: { childId: string; mealId: string; language: Language }) {
  const model = useDeviceReview(childId, mealId);
  const s = copyFor(language);
  if (model.loading && !model.value) return (
    <SafeAreaView style={styles.center}><ActivityIndicator color={colors.homePrimary} /></SafeAreaView>
  );
  if (model.loadError && !model.value) return <SafeAreaView style={styles.center}>
    <Text style={styles.error}>{s.afterMealReview.loadFailed}</Text>
    <MealFlowButton label={s.common.retry} onPress={() => { void model.reload(); }} />
  </SafeAreaView>;
  if (model.value && !model.submitted) return <DeviceReviewScreen model={model} language={language} />;
  return <ReviewEditor mealId={mealId} />;
}

function ReviewEditor({ mealId }: { mealId?: string }) {
  const profile = useProfile();
  const review = useAfterMealReview(profile.profile, mealId ?? '');
  const s = copyFor(profile.language);
  const back = () => { if (review.saving) return; if (!review.back()) router.back(); };
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => listener.remove();
  });

  if (profile.status === 'loading') return (
    <SafeAreaView style={styles.center}><ActivityIndicator color={colors.homePrimary} /><Text style={styles.message}>{s.common.loading}</Text></SafeAreaView>
  );
  if (profile.status === 'error' || !profile.profile) return (
    <SafeAreaView style={styles.center}><Text style={styles.message}>{s.common.saveFailed}</Text><MealFlowButton label={s.common.home} onPress={() => router.replace('/')} /></SafeAreaView>
  );
  if (review.loading) return (
    <SafeAreaView style={styles.center}><ActivityIndicator color={colors.homePrimary} /><Text style={styles.message}>{s.common.loading}</Text></SafeAreaView>
  );
  if (review.connectionFailed) return (
    <SafeAreaView style={styles.root}>
      <ConnectionErrorView language={profile.language} onRetry={review.retryLoad} />
      <MealTextButton label={s.common.home} onPress={() => router.replace('/(main)/home')} />
    </SafeAreaView>
  );
  if (review.loadError) return (
    <SafeAreaView style={styles.center}>
      <Text style={styles.error}>{s.afterMealReview.loadFailed}</Text>
      <MealFlowButton label={s.common.retry} onPress={review.retryLoad} />
      <MealTextButton label={s.common.home} onPress={() => router.replace('/(main)/home')} />
    </SafeAreaView>
  );
  if (review.missingMeal || !review.meal || !review.draft) return (
    <SafeAreaView style={styles.center}>
      <Text style={styles.error}>{s.afterMealReview.missingMeal}</Text>
      <MealFlowButton label={s.common.home} onPress={() => router.replace('/(main)/home')} />
    </SafeAreaView>
  );

  const draft = review.draft;
  const targets = difficultyTargets(review.meal.foods, draft.outcomes);
  const difficultyForms = Object.fromEntries(targets.map((target) => {
    const input = draft.difficultyInputs[target.id] ?? { category: null, value: '', note: '' };
    return [target.id, {
      options: input.category === 'texture' ? textureQuestions[input.subcategory ?? ''] ?? [] : input.category ? difficultyOptions[input.category] : [],
      canAdd: canAddDifficulty(input.category, input.value, input.note, input.category === 'texture' ? input.subcategory ?? '' : undefined),
      showNote: difficultyNeedsNote(input.category, input.value),
    }];
  }));

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: draft.step !== 'outcomes' }} />
      <AfterMealReviewView
        meal={review.meal}
        draft={draft}
        childName={profile.profile.childName}
        language={profile.language}
        saveStatus={review.saveStatus}
        finalSaveState={review.finalSaveState}
        deviceSaveError={review.deviceSaveError}
        photoError={review.photoError}
        afterPhotoUnreadable={review.afterPhotoUnreadable}
        picking={review.picking}
        saving={review.saving}
        canContinueOutcomes={review.canContinueOutcomes}
        editingFood={review.editingFood}
        ingredient={review.ingredient}
        difficultyTargets={targets}
        difficultyForms={difficultyForms}
        onBack={back}
        onGo={review.go}
        onPick={(source) => { void review.pick(source); }}
        onRemovePhoto={review.removePhoto}
        onFullPhoto={(side) => {
          void review.retrySave().then(
            () => router.push({ pathname: '/after-meal-photo', params: { mealId, side } }),
            () => undefined,
          );
        }}
        onImageError={review.markImageError}
        onManual={review.manual}
        onSaveExit={() => { void review.retrySave().then(() => router.replace('/(main)/home'), () => undefined); }}
        onToggleIngredient={review.toggleIngredient}
        onSelectOutcome={review.chooseOutcome}
        onEditFood={review.editFood}
        onRemoveFood={(id) => { void review.removeFood(id); }}
        onChangeFood={review.changeFood}
        onSaveFood={() => { void review.saveFood(); }}
        onCancelFoodEdit={review.cancelFoodEdit}
        onIngredientChange={review.setIngredient}
        onAddIngredient={review.addIngredient}
        onRemoveIngredient={(name) => { review.removeIngredient(name); }}
        onDifficultyInput={review.setDifficultyInput}
        onAddDifficulty={review.addDifficultyTag}
        onRemoveDifficulty={review.removeDifficultyTag}
        onSave={() => { void review.finish(); }}
        onRetrySave={() => { void review.retrySave(); }}
        onSavedSuggestions={() => router.replace({ pathname: '/section/[name]', params: { name: 'ideas' } })}
        onHome={() => router.replace('/(main)/home')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.homeBackground },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.homeBackground },
  message: { color: colors.homeText, fontSize: 16 },
  error: { color: colors.error, fontSize: 16 },
});
