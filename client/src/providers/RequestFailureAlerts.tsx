// AI-generated with GPT-6, 2026-11-30, reviewed by Haechan Jung
// Changed: 앱 전체 서버 요청 실패 안내 연결

import { useEffect } from 'react';
import { showRequestFailureAlert } from '../components/showRequestFailureAlert';
import { subscribeRequestFailures } from '../util/requestFailureNotice';
import { useProfile } from './ProfileProvider';

export function RequestFailureAlerts() {
  const { language } = useProfile();
  useEffect(() => subscribeRequestFailures(kind => {
    showRequestFailureAlert(language, kind);
  }), [language]);
  return null;
}
