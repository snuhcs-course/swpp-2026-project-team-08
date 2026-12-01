// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 저장 리뷰 완료·수동 제출 화면

import { router } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';
import { DeviceSavedLayout } from '../../../components/DeviceSavedLayout';
import { AppButton } from '../../../components/AppButton';
import { MealSavedPanel } from '../../../components/MealSavedPanel';
import type { Language } from '../../../types/profile';
import { colors } from '../../../util/colors';
import { copyFor } from '../../../util/strings';
import { displayDate } from '../../../util/date';
import type { useDeviceReview } from '../hooks/useDeviceReview';

export function DeviceReviewScreen({ model, language }: {
  model: ReturnType<typeof useDeviceReview>; language: Language;
}) {
  const value = model.value;
  const s = copyFor(language);
  const m = s.afterMealReview;
  const home = () => { if (!model.saving) router.replace('/(main)/home'); };
  const layout = { title: s.mealCheckin.deviceSaved, language, saving: model.saving, onBack: home };

  if (model.loading && !value) return <DeviceSavedLayout {...layout}>
    <ActivityIndicator color={colors.homePrimary} />
  </DeviceSavedLayout>;

  if (!value) return <DeviceSavedLayout {...layout}>
    <Text accessibilityRole="alert">{m.loadFailed}</Text>
    <AppButton label={s.common.retry} onPress={() => { void model.reload(); }} />
    <AppButton label={s.common.home} onPress={home} />
  </DeviceSavedLayout>;

  return <DeviceSavedLayout {...layout}>
    <MealSavedPanel
      title={s.mealCheckin.deviceSaved}
      message={m.deviceSavedHint}
      photos={[
        ...(value.detail.beforePhotoUri ? [{ uri: value.detail.beforePhotoUri, label: s.mealCheckin.beforeMealBadge }] : []),
        ...(value.review.afterPhoto ? [{ uri: value.review.afterPhoto.uri, label: s.mealCheckin.afterMealBadge }] : []),
      ]}
      mealTypeLabel={s.mealCheckin.types[value.detail.mealType]}
      date={displayDate(value.detail.mealDate, language)} foodNames={value.detail.foods.map(food => food.name)}
      actions={<>
        {model.saveError && <Text accessibilityRole="alert">
          {model.deviceSaveError ? m.deviceSaveFailed : s.common.saveFailed}
        </Text>}
        <AppButton label={model.saving ? s.common.saving : m.submitDeviceReview}
          disabled={model.saving} onPress={() => { void model.submit(); }} />
        <AppButton secondary label={s.common.home} disabled={model.saving} onPress={home} />
      </>} />
  </DeviceSavedLayout>;
}
