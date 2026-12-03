// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: 동의 전 미전송과 화면·이탈 기록 검사
// AI-generated with Claude Fable 5.2, 2026-12-01, reviewed by Luna Kim
// Changed: 사진 선택 중 앱 이탈 미기록 검사

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');

const telemetry = require('../../../src/data/device/telemetry.ts');

function fakeSink() {
  const calls = [];
  return {
    calls,
    sink: {
      setEnabled: (enabled) => { calls.push(['enabled', enabled]); },
      setUser: (userId) => { calls.push(['user', userId]); },
      log: (name, params) => { calls.push(['log', name, params]); },
    },
  };
}

beforeEach(() => telemetry.resetTelemetry());

test('동의한 사용자가 설정되기 전에는 아무것도 보내지 않는다', async () => {
  const { calls, sink } = fakeSink();
  telemetry.installTelemetrySink(sink);

  telemetry.logTelemetryEvent('checkin_start', { resumed: 0 });
  telemetry.trackTelemetryScreen('home');
  telemetry.trackTelemetryExit('left_app');
  await telemetry.flushTelemetry();

  assert.deepEqual(calls, []);
});

test('동의 후에는 수집을 켠 뒤 이벤트를 보내고 undefined 값은 뺀다', async () => {
  const { calls, sink } = fakeSink();
  telemetry.installTelemetrySink(sink);

  telemetry.setTelemetryAccess('user-1');
  telemetry.logTelemetryEvent('checkin_save', { duration_sec: undefined, food_count: 2, resumed: 0 });
  await telemetry.flushTelemetry();

  assert.deepEqual(calls, [
    ['enabled', true], ['user', 'user-1'],
    ['log', 'checkin_save', { food_count: 2, resumed: 0 }],
  ]);
});

test('접근을 끄면 수집을 끄고 이후 이벤트를 보내지 않는다', async () => {
  const { calls, sink } = fakeSink();
  telemetry.installTelemetrySink(sink);
  telemetry.setTelemetryAccess('user-1');

  telemetry.setTelemetryAccess(null);
  telemetry.logTelemetryEvent('review_start', { resumed: 0, is_edit: 0 });
  await telemetry.flushTelemetry();

  assert.deepEqual(calls.slice(2), [['enabled', false], ['user', null]]);
});

test('단계가 바뀔 때만 화면을 기록하고 이탈에는 현재 단계를 붙인다', async () => {
  const { calls, sink } = fakeSink();
  telemetry.installTelemetrySink(sink);
  telemetry.setTelemetryAccess('user-1');
  const step = (name, index, unsaved) => ({ flow: 'checkin', step: name, stepIndex: index, stepCount: 5, unsaved });

  telemetry.setTelemetryFlow(step('details', 1, false));
  telemetry.setTelemetryFlow(step('details', 1, true));
  telemetry.trackTelemetryExit('left_app');
  telemetry.setTelemetryFlow(step('photo', 2, true));
  await telemetry.flushTelemetry();

  assert.deepEqual(calls.slice(2), [
    ['log', 'screen_view', { screen_name: 'checkin/details', flow: 'checkin', step: 'details', step_index: 1, step_count: 5 }],
    ['log', 'flow_exit', { how: 'left_app', screen_name: 'checkin/details', flow: 'checkin', step: 'details', unsaved: 1 }],
    ['log', 'screen_view', { screen_name: 'checkin/photo', flow: 'checkin', step: 'photo', step_index: 2, step_count: 5 }],
  ]);
});

test('흐름을 벗어나면 이탈을 라우트 화면으로 기록한다', async () => {
  const { calls, sink } = fakeSink();
  telemetry.installTelemetrySink(sink);
  telemetry.setTelemetryAccess('user-1');
  telemetry.trackTelemetryScreen('home');
  telemetry.setTelemetryFlow({ flow: 'review', step: 'outcomes', stepIndex: 3, stepCount: 5, unsaved: true });

  telemetry.clearTelemetryFlow('checkin');
  telemetry.clearTelemetryFlow('review');
  telemetry.trackTelemetryExit('left_app');
  await telemetry.flushTelemetry();

  assert.deepEqual(calls.at(-1), ['log', 'flow_exit', { how: 'left_app', screen_name: 'home' }]);
});

test('전송 실패는 앱으로 전달되지 않고 다음 이벤트도 계속 보낸다', async () => {
  const sent = [];
  telemetry.installTelemetrySink({
    setEnabled: () => { throw new Error('native failure'); },
    setUser: () => Promise.reject(new Error('native failure')),
    log: (name) => { sent.push(name); if (name === 'checkin_start') throw new Error('native failure'); },
  });

  telemetry.setTelemetryAccess('user-1');
  telemetry.logTelemetryEvent('checkin_start', { resumed: 0 });
  telemetry.logTelemetryEvent('reason_skip', {});
  await telemetry.flushTelemetry();

  assert.deepEqual(sent, ['checkin_start', 'reason_skip']);
});

const exitsOf = (calls) => calls
  .filter((call) => call[1] === 'flow_exit').map((call) => call[2].how);

test('사진 선택 화면이 열려 있는 동안은 앱 이탈을 기록하지 않는다', async () => {
  const { calls, sink } = fakeSink();
  telemetry.installTelemetrySink(sink);
  telemetry.setTelemetryAccess('user-1');
  telemetry.trackTelemetryScreen('home');

  const release = telemetry.holdTelemetryExit();
  telemetry.trackTelemetryExit('left_app');
  telemetry.trackTelemetryExit('back');
  release();
  telemetry.trackTelemetryExit('left_app');
  await telemetry.flushTelemetry();

  assert.deepEqual(exitsOf(calls), ['back', 'left_app']);
});

test('겹친 보류는 모두 풀려야 앱 이탈을 다시 기록하고 같은 해제는 한 번만 센다', async () => {
  const { calls, sink } = fakeSink();
  telemetry.installTelemetrySink(sink);
  telemetry.setTelemetryAccess('user-1');
  telemetry.trackTelemetryScreen('home');

  const first = telemetry.holdTelemetryExit();
  const second = telemetry.holdTelemetryExit();
  first();
  first();
  telemetry.trackTelemetryExit('left_app');
  second();
  telemetry.trackTelemetryExit('left_app');
  await telemetry.flushTelemetry();

  assert.deepEqual(exitsOf(calls), ['left_app']);
});
