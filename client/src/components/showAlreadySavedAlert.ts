// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 이미 저장된 식사 안내와 확인 대기 공통화

import { Alert } from 'react-native';
import type { Language } from '../types/profile';
import { copyFor } from '../util/strings';

export function showAlreadySavedAlert(language: Language): Promise<void> {
  const copy = copyFor(language);
  return new Promise(resolve => {
    Alert.alert(copy.mealCheckin.alreadySaved, undefined,
      [{ text: copy.common.confirm, onPress: () => resolve() }],
      { cancelable: false });
  });
}
