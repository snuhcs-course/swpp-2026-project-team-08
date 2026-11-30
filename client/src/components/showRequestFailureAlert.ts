// AI-generated with GPT-6, 2026-11-30, reviewed by Haechan Jung
// Changed: 서버 요청 실패 Alert와 중복 표시 방지

import { Alert } from 'react-native';
import type { Language } from '../types/profile';
import type { RequestFailureKind } from '../util/requestFailureNotice';
import { copyFor } from '../util/strings';

let visible = false;

export function showRequestFailureAlert(language: Language, kind: RequestFailureKind): void {
  if (visible) return;
  const copy = copyFor(language);
  const message = kind === 'connection' ? copy.connectionError : copy.requestError;
  const dismiss = () => { visible = false; };
  visible = true;
  try {
    Alert.alert(message.title, message.message,
      [{ text: copy.connectionError.confirm, onPress: dismiss }],
      { cancelable: false, onDismiss: dismiss });
  } catch (error) {
    dismiss();
    throw error;
  }
}
