// AI-generated with GPT-6, 2026-12-02, reviewed by Seoyeon Heo
// Changed: Firebase 네이티브 모듈 유무에 따른 Telemetry 연결 검사

const assert = require('node:assert/strict');
const { beforeEach, test } = require('node:test');
require('../../helpers/register.cjs');
const { mockModules } = require('../../helpers/mock-modules.cjs');

const subject = require.resolve('../../../src/data/device/firebaseTelemetry.native.ts');

beforeEach(() => { delete require.cache[subject]; });

test('Firebase 네이티브 모듈이 없는 앱은 Firebase를 가져오지 않는다', (t) => {
  t.after(mockModules((name) => {
    if (name === 'react-native') return { TurboModuleRegistry: { get: () => null } };
    if (name.startsWith('@react-native-firebase/')) throw new Error(`Unexpected import: ${name}`);
  }));

  assert.equal(require(subject).firebaseTelemetrySink, null);
});

test('Firebase 네이티브 모듈이 있으면 수집 설정과 화면 이벤트를 전달한다', async (t) => {
  const analytics = {};
  const crashlytics = {};
  const calls = [];
  t.after(mockModules((name) => {
    if (name === 'react-native') {
      return { TurboModuleRegistry: { get: (moduleName) => moduleName === 'NativeRNFBTurboApp' ? {} : null } };
    }
    if (name === '@react-native-firebase/analytics') {
      return {
        getAnalytics: () => analytics,
        setAnalyticsCollectionEnabled: (...args) => calls.push(args),
        logScreenView: (...args) => calls.push(args),
      };
    }
    if (name === '@react-native-firebase/crashlytics') {
      return {
        getCrashlytics: () => crashlytics,
        setCrashlyticsCollectionEnabled: (...args) => calls.push(args),
      };
    }
  }));

  const { firebaseTelemetrySink } = require(subject);
  await firebaseTelemetrySink.setEnabled(true);
  await firebaseTelemetrySink.log('screen_view', { screen_name: 'home' });

  assert.deepEqual(calls, [
    [analytics, true],
    [crashlytics, true],
    [analytics, { screen_name: 'home', screen_class: 'home' }],
  ]);
});
