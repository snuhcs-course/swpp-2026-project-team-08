// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Firebase Analytics·Crashlytics로 Telemetry 전송
// AI-generated with GPT-6, 2026-12-02, reviewed by Seoyeon Heo
// Changed: 등록된 네이티브 Firebase 모듈이 있을 때만 Telemetry 연결

import { TurboModuleRegistry } from 'react-native';
import type { TelemetrySink } from './telemetry';

function createFirebaseTelemetrySink(): TelemetrySink | null {
  if (!TurboModuleRegistry.get('NativeRNFBTurboApp')) return null;

  function loadFirebase() {
    return Promise.all([
      import('@react-native-firebase/analytics'),
      import('@react-native-firebase/crashlytics'),
    ]);
  }

  let modules: ReturnType<typeof loadFirebase> | undefined;

  return {
    setEnabled: async (enabled) => {
      const [analytics, crashlytics] = await (modules ??= loadFirebase());
      await analytics.setAnalyticsCollectionEnabled(analytics.getAnalytics(), enabled);
      await crashlytics.setCrashlyticsCollectionEnabled(crashlytics.getCrashlytics(), enabled);
    },
    setUser: async (userId) => {
      const [analytics, crashlytics] = await (modules ??= loadFirebase());
      await analytics.setUserId(analytics.getAnalytics(), userId);
      await crashlytics.setUserId(crashlytics.getCrashlytics(), userId ?? '');
    },
    log: async (name, params) => {
      const [analytics] = await (modules ??= loadFirebase());
      const instance = analytics.getAnalytics();
      if (name === 'screen_view') {
        const screenName = String(params.screen_name);
        return analytics.logScreenView(instance, { ...params, screen_name: screenName, screen_class: screenName });
      }
      return analytics.logEvent(instance, name, params);
    },
  };
}

/** Collection stays off (see firebase.json) until `setEnabled(true)` runs after consent. */
export const firebaseTelemetrySink = createFirebaseTelemetrySink();
