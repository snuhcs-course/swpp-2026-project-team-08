// AI-generated with GPT-6, 2026-11-30, reviewed by Haechan Jung
// Changed: 화면과 입력을 유지하는 공통 시스템 연결 안내

import { Alert } from 'react-native';
import type { Language } from '../types/profile';
import { copyFor } from '../util/strings';

export function showConnectionErrorAlert(language: Language): void {
  const copy = copyFor(language).connectionError;
  Alert.alert(copy.title, copy.message, [{ text: copy.confirm }]);
}
