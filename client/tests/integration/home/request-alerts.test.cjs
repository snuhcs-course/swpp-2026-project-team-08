// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 홈 자동 조회와 사용자 재시도의 단일·동시 실패 Alert 검증

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, act, waitFor } = require('../../helpers/meal-checkin-screen.cjs');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { showRequestFailureAlert } = require('../../../src/components/showRequestFailureAlert.ts');
const { mealResponse } = require('../../fixtures/server-meal.cjs');

for (const [failure, failedPath] of [
  ['connection', null], ['request', null],
  ['connection', '/api/v1/meals'], ['request', '/api/v1/meals'],
  ['connection', '/api/v1/suggestions'], ['request', '/api/v1/suggestions'],
]) {
  test(`${failure === 'connection' ? '연결 실패' : '서버 오류'} (${failedPath ?? '두 조회 모두'}): 자동 조회는 안내를 생략하고 재시도는 Alert 하나를 표시한다`, async t => {
    const alerts = [];
    t.mock.method(require('react-native-web').Alert, 'alert', (...args) => alerts.push(args));
    const unsubscribe = subscribeRequestFailures(kind => showRequestFailureAlert('en', kind));
    t.after(() => { unsubscribe(); alerts.at(-1)?.[2][0].onPress(); });
    let fail = true;
    let requests = 0;
    const respond = (path, method) => {
      if (method !== 'GET' || !['/api/v1/meals', '/api/v1/suggestions'].includes(path)) return;
      requests++;
      if (!fail || (failedPath && path !== failedPath)) {
        return Response.json(path.endsWith('/meals') ? [mealResponse()] : []);
      }
      if (failure === 'connection') throw new TypeError('offline');
      return Response.json({ error_code: 'UNAVAILABLE' }, { status: 503 });
    };
    const app = await mountMeal(t, { initialPath: '/home', respond });
    await waitFor(() => control(app, 'button', 'Retry'));
    assert.equal(alerts.length, 0);
    assert.ok(requests >= 2);
    await act(async () => { await app.client.invalidateQueries(); });
    assert.equal(alerts.length, 0);
    await click(control(app, 'button', 'Retry'));
    await waitFor(() => alerts.length === 1);
    assert.equal(alerts[0][0], failure === 'connection' ? 'Unable to connect' : 'Request failed');
    alerts[0][2][0].onPress();
    await act(async () => { await app.client.invalidateQueries(); });
    assert.equal(alerts.length, 1);
    fail = false;
    await click(control(app, 'button', 'Retry'));
    await waitFor(() => app.container.textContent.includes('Awaiting review'));
    assert.equal(alerts.length, 1);
    await app.unmount();
    fail = true;
    const reopened = await mountMeal(t, { initialPath: '/home', respond });
    await waitFor(() => control(reopened, 'button', 'Retry'));
    assert.equal(alerts.length, 1);
  });
}
