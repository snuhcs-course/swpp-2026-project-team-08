// AI-generated with Claude Fable 5.2, 2026-12-08, reviewed by Luna Kim
// Changed: 서버 요청 응답 시간 기록 검사

const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');

const { mockModules } = require('../../helpers/mock-modules.cjs');
const restoreMocks = mockModules((name) => {
  if (name === 'expo-constants') return { default: {} };
  if (name.endsWith('/storage/authStorage')) return {
    readSession: async () => null,
    saveSession: async () => {},
  };
  return undefined;
});

const { apiRequest } = require('../../../src/data/network/apiClient.ts');
const telemetry = require('../../../src/data/device/telemetry.ts');

restoreMocks();

const originalFetch = global.fetch;
let calls;

beforeEach(() => {
  calls = [];
  telemetry.resetTelemetry();
  telemetry.installTelemetrySink({
    setEnabled: async () => {},
    setUser: async () => {},
    log: async (name, params) => { calls.push({ name, params }); },
  });
  telemetry.setTelemetryAccess('user-1');
});

afterEach(() => {
  global.fetch = originalFetch;
  telemetry.resetTelemetry();
});

const responses = async () => {
  await telemetry.flushTelemetry();
  return calls.filter((call) => call.name === 'api_response').map((call) => call.params);
};
const json = (status, body) => new Response(JSON.stringify(body), { status });

test('성공한 요청은 경로 이름과 응답 시간을 기록하고 결과를 그대로 돌려준다', async () => {
  global.fetch = async () => json(200, { id: 128 });

  const result = await apiRequest('/api/v1/meals/128?full=1', {}, { notifyFailure: false });
  const [event] = await responses();

  assert.deepEqual(result, { id: 128 });
  assert.equal(event.endpoint, '/api/v1/meals/:id');
  assert.equal(event.method, 'GET');
  assert.equal(event.ok, 1);
  assert.equal(typeof event.duration_ms, 'number');
  assert.ok(event.duration_ms >= 0);
  assert.equal('reason' in event, false);
});

test('서버 오류는 실패로 기록하고 같은 오류를 그대로 던진다', async () => {
  global.fetch = async () => json(502, { error_code: 'GENERATION_FAILED' });

  await assert.rejects(
    apiRequest('/api/v1/suggestions', { method: 'post' }, { notifyFailure: false }),
    (error) => error.name === 'ApiError' && error.status === 502,
  );
  const [event] = await responses();

  assert.equal(event.endpoint, '/api/v1/suggestions');
  assert.equal(event.method, 'POST');
  assert.equal(event.ok, 0);
  assert.equal(event.reason, 'server');
  assert.equal(event.status, 502);
});

test('취소한 요청은 응답 시간을 기록하지 않는다', async () => {
  const controller = new AbortController();
  global.fetch = async () => {
    controller.abort();
    throw Object.assign(new Error('Aborted'), { name: 'AbortError' });
  };

  await assert.rejects(
    apiRequest('/api/v1/meals', { signal: controller.signal }, { notifyFailure: false }),
  );

  assert.deepEqual(await responses(), []);
});

test('동의 전에는 응답 시간을 보내지 않는다', async () => {
  telemetry.setTelemetryAccess(null);
  global.fetch = async () => json(200, {});

  await apiRequest('/api/v1/auth/me', {}, { notifyFailure: false });

  assert.deepEqual(await responses(), []);
});
