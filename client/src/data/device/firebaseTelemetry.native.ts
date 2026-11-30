// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Firebase Analytics·Crashlytics로 Telemetry 전송

import {
  getAnalytics,
  logEvent,
  logScreenView,
  setAnalyticsCollectionEnabled,
  setUserId as setAnalyticsUserId,
} from '@react-native-firebase/analytics';
import {
  getCrashlytics,
  setCrashlyticsCollectionEnabled,
  setUserId as setCrashlyticsUserId,
} from '@react-native-firebase/crashlytics';
import type { TelemetrySink } from './telemetry';

/** Collection stays off (see firebase.json) until `setEnabled(true)` runs after consent. */
export const firebaseTelemetrySink: TelemetrySink | null = {
  setEnabled: async (enabled) => {
    await setAnalyticsCollectionEnabled(getAnalytics(), enabled);
    await setCrashlyticsCollectionEnabled(getCrashlytics(), enabled);
  },
  setUser: async (userId) => {
    await setAnalyticsUserId(getAnalytics(), userId);
    await setCrashlyticsUserId(getCrashlytics(), userId ?? '');
  },
  log: (name, params) => {
    if (name === 'screen_view') {
      const screenName = String(params.screen_name);
      return logScreenView(getAnalytics(), { ...params, screen_name: screenName, screen_class: screenName });
    }
    return logEvent(getAnalytics(), name, params);
  },
};
