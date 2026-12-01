// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: MyPage 언어 전환 연결 및 미사용 언어 코드 정리
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 체크인 기기 저장과 수동 제출

import { Redirect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfile } from '../providers/ProfileProvider';
import { MealCheckinScreen } from '../features/meal-checkin/screens/MealCheckinScreen';
import { DeviceMealScreen } from '../features/meal-checkin/screens/DeviceMealScreen';
import { colors } from '../util/colors';
export default function MealCheckinEntry() {
  const model = useProfile();
  const { intent, startAfterMealId, tryingSuggestionId, localMealId } = useLocalSearchParams<{
    intent?: string;
    localMealId?: string;
    tryingSuggestionId?: string;
    startAfterMealId?: string;
  }>();
  if (model.status === 'loading')
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.homeBackground }}>
        <ActivityIndicator color={colors.homePrimary} />
      </SafeAreaView>
    );
  if (model.status === 'error' || !model.profile) return <Redirect href="/" />;
  if (localMealId) return <DeviceMealScreen key={`${model.profile.id}:${localMealId}`}
    childId={model.profile.id} mealId={localMealId} language={model.language} />;
  return (
    <MealCheckinScreen
      key={model.profile.id}
      childId={model.profile.id}
      startAfterMealId={startAfterMealId}
      tryingSuggestionId={tryingSuggestionId}
      language={model.language}
      afterMealIntent={intent === 'after-meal'}
    />
  );
}
