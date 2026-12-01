// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 공통 실패 안내와 요청별 안내 제외·취소·인증 복구 검증

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { renderHook } = require('../../helpers/react-harness.cjs');
const { mockModules } = require('../../helpers/mock-modules.cjs');

const alerts = [];
let language = 'ko';
let session = null;
let storageError = null;
mockModules(name => {
  if (name === 'expo-constants') return { default: {} };
  if (name === 'react-native') return { Alert: { alert: (...args) => alerts.push(args) } };
  if (name === './ProfileProvider') return { useProfile: () => ({ language }) };
  if (name.endsWith('/storage/authStorage')) return {
    readSession: async () => { if (storageError) throw storageError; return session; },
    saveSession: async value => { session = value; },
  };
});
const { apiRequest, ApiError } = require('../../../src/data/network/apiClient.ts');
const { RequestFailureAlerts } = require('../../../src/providers/RequestFailureAlerts.tsx');

beforeEach(() => {
  alerts.at(-1)?.[2][0].onPress();
  alerts.length = 0;
  language = 'ko';
  session = null;
  storageError = null;
});

const mount = t => renderHook(t, () => RequestFailureAlerts());

for (const path of ['/api/v1/auth/login', '/api/v1/onboarding', '/api/v1/meals', '/api/v1/suggestions']) {
  test(`${path}: 화면별 처리 없이 통신 실패를 공통 Alert로 표시한다`, async t => {
    await mount(t);
    t.mock.method(global, 'fetch', async () => { throw new TypeError('Network request failed'); });
    await assert.rejects(apiRequest(path));
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0][1], '네트워크 연결을 확인해주세요');
  });
}

test('HTTP 오류는 요청 실패 안내를 표시하고 호출자에게 원래 오류를 전달한다', async t => {
  await mount(t);
  for (const [status, body, code] of [
    [401, '{"error_code":"INVALID_CREDENTIALS"}', 'INVALID_CREDENTIALS'],
    [409, '{"error_code":"EMAIL_ALREADY_EXISTS"}', 'EMAIL_ALREADY_EXISTS'],
    [500, '<html>Unavailable</html>', 'UNKNOWN'],
  ]) {
    t.mock.method(global, 'fetch', async () => new Response(body, { status }));
    await assert.rejects(apiRequest('/api/v1/auth/login'), error =>
      error instanceof ApiError && error.status === status && error.errorCode === code);
    assert.equal(alerts.at(-1)[1], '요청에 실패했어요. 다시 시도해주세요.');
    alerts.at(-1)[2][0].onPress();
  }
  assert.equal(alerts.length, 3);
});

test('동시 실패는 Alert 하나로 안내하고 닫은 뒤에는 현재 언어로 다시 안내한다', async t => {
  const app = await mount(t);
  t.mock.method(global, 'fetch', async () => { throw new TypeError('offline'); });
  const results = await Promise.allSettled([apiRequest('/meals'), apiRequest('/suggestions')]);
  assert.ok(results.every(result => result.status === 'rejected'));
  assert.equal(alerts.length, 1);
  alerts[0][3].onDismiss();
  language = 'en';
  await app.rerender();
  await assert.rejects(apiRequest('/meals'));
  assert.equal(alerts.length, 2);
  assert.equal(alerts[1][1], 'Please check your network connection.');
});

test('요청 성공과 인증 갱신 후 성공에는 Alert를 표시하지 않는다', async t => {
  await mount(t);
  session = { accessToken: 'old', refreshToken: 'refresh', user: { id: '1' } };
  t.mock.method(global, 'fetch', async (url, init) => {
    if (url.endsWith('/refresh')) return new Response('{"access_token":"new","refresh_token":"next"}');
    if (new Headers(init.headers).get('Authorization') === 'Bearer old') return new Response('{}', { status: 401 });
    return new Response('[]');
  });
  assert.deepEqual(await apiRequest('/meals'), []);
  t.mock.method(global, 'fetch', async () => new Response(null, { status: 204 }));
  assert.equal(await apiRequest('/meals', { method: 'DELETE' }), undefined);
  assert.equal(alerts.length, 0);
});

test('인증 갱신에 실패하면 최종 실패 안내를 한 번만 표시한다', async t => {
  await mount(t);
  session = { accessToken: 'old', refreshToken: 'refresh', user: { id: '1' } };
  t.mock.method(global, 'fetch', async url => {
    if (url.endsWith('/refresh')) throw new TypeError('offline');
    return new Response('{}', { status: 401 });
  });
  await assert.rejects(apiRequest('/meals'));
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0][1], '네트워크 연결을 확인해주세요');
});

test('요청 취소와 기기 세션 저장소 오류에는 서버 요청 실패 안내를 표시하지 않는다', async t => {
  await mount(t);
  const controller = new AbortController();
  controller.abort();
  t.mock.method(global, 'fetch', async () => { throw new TypeError('cancelled'); });
  await assert.rejects(apiRequest('/meals', { signal: controller.signal }));
  t.mock.method(global, 'fetch', async () => { throw new DOMException('cancelled', 'AbortError'); });
  await assert.rejects(apiRequest('/meals'));
  storageError = new Error('Storage unavailable');
  await assert.rejects(apiRequest('/meals'), error => error === storageError);
  assert.equal(alerts.length, 0);
});

test('응답 본문 수신 중 연결 끊김과 잘못된 JSON 응답도 안내한다', async t => {
  await mount(t);
  t.mock.method(global, 'fetch', async () => ({
    status: 200, ok: true, text: async () => { throw new TypeError('connection closed'); },
  }));
  await assert.rejects(apiRequest('/meals'));
  assert.equal(alerts[0][1], '네트워크 연결을 확인해주세요');
  alerts[0][2][0].onPress();
  t.mock.method(global, 'fetch', async () => new Response('invalid json'));
  await assert.rejects(apiRequest('/meals'), /INVALID_RESPONSE/);
  assert.equal(alerts[1][1], '요청에 실패했어요. 다시 시도해주세요.');
});


test('자동 조회의 안내 제외 옵션은 동시 사용자 요청의 Alert를 막지 않는다', async t => {
  await mount(t);
  t.mock.method(global, 'fetch', async () => { throw new TypeError('offline'); });
  const [automatic, explicit] = await Promise.allSettled([
    apiRequest('/meals', {}, { notifyFailure: false }),
    apiRequest('/suggestions', { method: 'POST' }),
  ]);
  assert.equal(automatic.status, 'rejected');
  assert.equal(explicit.status, 'rejected');
  assert.equal(alerts.length, 1);
  alerts[0][2][0].onPress();
  await assert.rejects(apiRequest('/meals', {}, { notifyFailure: false }));
  assert.equal(alerts.length, 1);
});
