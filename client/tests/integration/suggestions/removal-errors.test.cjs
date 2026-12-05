// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 저장 추천 바텀시트 삭제 실패의 Alert·문구·재시도 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, waitForModal, modal } = require('../../helpers/meal-checkin-screen.cjs');
const { homeSuggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { showRequestFailureAlert } = require('../../../src/components/showRequestFailureAlert.ts');

for (const failure of ['connection', 'request']) {
  test(`저장 추천 삭제 ${failure} 실패는 상세를 유지하고 오류에 맞는 안내 후 재시도한다`, async t => {
    const alerts = [];
    t.mock.method(require('react-native-web').Alert, 'alert', (...args) => alerts.push(args));
    t.after(subscribeRequestFailures(kind => showRequestFailureAlert('en', kind)));
    t.after(() => alerts.forEach(args => args[2][0].onPress()));
    const card = homeSuggestionResponse({ status: 'SAVED', saved_at: '2026-12-02T00:00:00Z' });
    let removed = false;
    let failing = true;
    let attempts = 0;
    const app = await mountMeal(t, { initialPath: '/section/ideas', respond(path, method) {
      if (path === '/api/v1/suggestions' && method === 'GET') return Response.json(removed ? [] : [card]);
      if (path === `/api/v1/suggestions/${card.id}/saved` && method === 'DELETE') {
        attempts++;
        if (failing) {
          if (failure === 'connection') throw new TypeError('offline');
          return Response.json({}, { status: 503 });
        }
        removed = true;
        return new Response(null, { status: 204 });
      }
    } });
    const cardButton = () => [...app.container.querySelectorAll('[role="button"]')]
      .find(button => button.textContent.includes(card.what_to_try));
    await waitFor(cardButton);
    await click(cardButton());
    await waitForModal(card.what_to_try);
    await click(control(modal(), 'button', 'Remove'));
    await waitFor(() => alerts.length === 1
      && control(modal(), 'button', 'Remove').getAttribute('aria-disabled') !== 'true');
    assert.equal(alerts.length, 1);
    assert.equal(!!modal().container.querySelector('[role="alert"]'), failure === 'request');
    assert.ok(control(modal(), 'heading', card.what_to_try));
    assert.equal(attempts, 1);
    alerts[0][2][0].onPress();
    failing = false;
    await click(control(modal(), 'button', 'Remove'));
    await waitFor(() => removed && !document.querySelector('[role="dialog"]'));
    assert.equal(attempts, 2);
    assert.equal(cardButton(), undefined);
    assert.equal(alerts.length, 1);
  });
}
