// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 앱 공통 정책으로 식사 기록 날짜 선택·해제 후 Retry 단일 요청·Alert 검증
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Verify retry with a date selected and after clearing it
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act } = require('../../helpers/meal-checkin-screen.cjs');
const { mealLogKeys } = require('../../../src/data/queries/mealLogQueries.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { showRequestFailureAlert } = require('../../../src/components/showRequestFailureAlert.ts');

for (const selected of [true, false]) for (const connection of [true, false]) {
  test(`날짜 ${selected ? '선택' : '해제'}: ${connection ? '연결' : '서버'} 오류 Retry는 한 번 요청하고 Alert를 한 번 표시한다`, async t => {
    const alerts = [];
    t.mock.method(require('react-native-web').Alert, 'alert', (...args) => {
      alerts.push(args);
      // 첫 Alert를 바로 닫아도 자동 재시도로 두 번째 Alert가 뜨지 않아야 한다.
      args[2][0].onPress();
    });
    t.after(subscribeRequestFailures(kind => showRequestFailureAlert('en', kind)));
    let requests = 0;
    let failing = true;
    const app = await mountMeal(t, { initialPath: '/section/mealLog', respond(path) {
      if (path !== '/api/v1/meals') return;
      requests++;
      if (!failing) return Response.json([]);
      if (connection) throw new TypeError('offline');
      return Response.json({}, { status: 503 });
    } });
    await waitFor(() => control(app, 'button', 'Retry'));
    await waitFor(() => app.client.isFetching() === 0);
    assert.ok(alerts.length > 0);
    assert.equal(alerts.length, requests, '화면 진입의 요청별 실패 Alert는 유지한다');
    // The default is no date. Pick a day before exercising either calendar state.
    assert.equal(app.container.querySelector('[aria-label="clear"]'), null);
    await click(control(app, 'button', 'Previous month'));
    await click(control(app, 'button', '15: 0 logs'));
    assert.ok(control(app, 'button', 'Selected 15'));
    if (!selected) {
      await click(control(app, 'button', 'clear'));
      assert.equal(app.container.querySelector('[aria-label="clear"]'), null);
    }
    const key = mealLogKeys.list('1', null);
    const before = requests;
    const initialAlerts = alerts.length;
    await click(control(app, 'button', 'Retry'));
    await waitFor(() => requests === before + 1 && app.client.getQueryState(key)?.fetchStatus === 'idle');
    assert.equal(alerts.length - initialAlerts, 1);
    assert.equal(requests - before, 1);
    assert.equal(app.client.getQueryState(key).fetchFailureCount, 1);
    // 자동 조회도 실패한 요청을 다시 시도하지 않고 한 번만 알린다.
    await act(async () => app.client.invalidateQueries({ queryKey: key }));
    assert.equal(requests - before, 2);
    assert.equal(alerts.length - initialAlerts, 2);
    failing = false;
    await waitFor(() => control(app, 'button', 'Retry'));
    await click(control(app, 'button', 'Retry'));
    await waitFor(() => app.client.getQueryState(key)?.status === 'success');
    assert.equal(alerts.length - initialAlerts, 2);
    assert.equal(requests - before, 3);
  });
}
