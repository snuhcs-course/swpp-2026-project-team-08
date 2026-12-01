// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 공통 기기 저장 화면 틀과 체크인 확인·제출·기기 저장 실패·완료 화면

import { router } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';
import { DeviceSavedLayout } from '../../../components/DeviceSavedLayout';
import { AppButton } from '../../../components/AppButton';
import { MealSavedPanel } from '../../../components/MealSavedPanel';
import { showAlreadySavedAlert } from '../../../components/showAlreadySavedAlert';
import type { Language } from '../../../types/profile';
import { colors } from '../../../util/colors';
import { copyFor } from '../../../util/strings';
import { displayDate } from '../../../util/date';
import { useDeviceMeal } from '../hooks/useDeviceMeal';
import { MealCompleteStepView } from './MealCompleteStepView';

export function DeviceMealScreen({ childId, mealId, language }: {
  childId: string; mealId: string; language: Language;
}) {
  const model = useDeviceMeal(childId, mealId);
  const meal = model.meal;
  const s = copyFor(language);
  const home = () => { if (!model.saving) router.replace('/(main)/home'); };
  const layout = { title: s.mealCheckin.deviceSaved, language, saving: model.saving, onBack: home };

  if (model.loading && !meal) return <DeviceSavedLayout {...layout}>
    <ActivityIndicator color={colors.homePrimary} />
  </DeviceSavedLayout>;

  if (!meal) return <DeviceSavedLayout {...layout}>
    <Text accessibilityRole="alert">{s.mealCheckin.loadFailed}</Text>
    <AppButton label={s.common.retry} onPress={() => { void model.reload(); }} />
    <AppButton label={s.common.home} onPress={home} />
  </DeviceSavedLayout>;

  if (model.submitted) return <DeviceSavedLayout {...layout} title={s.mealCheckin.titles.complete}>
    <MealCompleteStepView p={{
      draft: { ...meal, step: 'complete', editingFood: null, savedMealId: meal.id },
      language, onHome: home,
      onAfterMeal: () => router.replace({ pathname: '/after-meal-review', params: { mealId: meal.id } }),
    }} />
  </DeviceSavedLayout>;

  return <DeviceSavedLayout {...layout}>
    <MealSavedPanel
      title={s.mealCheckin.deviceSaved} message={s.mealCheckin.deviceSavedHint}
      photos={meal.photo ? [{ uri: meal.photo.uri, label: s.mealCheckin.beforeMealBadge }] : []}
      mealTypeLabel={s.mealCheckin.types[meal.mealType]} date={displayDate(meal.mealDate, language)}
      foodNames={meal.foods.map(food => food.name)}
      actions={<>
        {model.saveError && <Text accessibilityRole="alert">
          {model.deviceSaveError ? s.mealCheckin.deviceSaveFailed : s.mealCheckin.saveFailed}
        </Text>}
        <AppButton label={model.saving ? s.common.saving : s.mealCheckin.submitDeviceMeal}
          disabled={model.saving} onPress={() => {
            void model.submit().then(async result => {
              if (result?.kind === 'duplicate') {
                await showAlreadySavedAlert(language);
                router.replace('/(main)/home');
              }
            });
          }} />
        <AppButton secondary label={s.common.home} disabled={model.saving} onPress={home} />
      </>} />
  </DeviceSavedLayout>;
}
