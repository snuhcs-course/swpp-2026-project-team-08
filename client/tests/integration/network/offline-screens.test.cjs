// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 식사·저장 추천·추천 생성의 연결 안내와 HTTP 오류·재시도 검증
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Retest recovery with no initial date and batch suggestions
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor } = require('../../helpers/meal-checkin-screen.cjs');
const { mealResponse } = require('../../fixtures/server-meal.cjs');
const { homeSuggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { copyFor, suggestionCopyFor } = require('../../../src/util/strings.ts');
const { onlineManager } = require('@tanstack/react-query');

const cases = [
  { route: '/section/mealLog', path: '/api/v1/meals', method: 'GET',
    response: () => [mealResponse()], content: 'Rice', error: copyFor('en').mealLog.loadFailed },
  { route: '/section/ideas', path: '/api/v1/suggestions', method: 'GET',
    response: () => [homeSuggestionResponse({ status: 'SAVED' })], content: 'Try a little',
    error: suggestionCopyFor('en').loadFailed },
  { route: '/recommendation', path: '/api/v1/suggestions/batch', method: 'POST',
    response: () => [homeSuggestionResponse(),
      homeSuggestionResponse({ id: '32', what_to_try: 'Try a soft side' }),
      homeSuggestionResponse({ id: '33', what_to_try: 'Try a smaller portion' })],
    content: 'Try a little', error: suggestionCopyFor('en').generationTitle },
];
for (const scenario of cases) for (const connection of [true, false]) {
  test(`${scenario.route}: ${connection ? '연결 실패는 공통 연결 안내' : 'HTTP 오류는 기존 오류 안내'} 후 재시도한다`, async t => {
    let fail = true;
    if (connection) onlineManager.setOnline(false);
    t.after(() => onlineManager.setOnline(true));
    const app = await mountMeal(t, { initialPath: scenario.route, respond: (path, method) => {
      if (path !== scenario.path || method !== scenario.method) return;
      if (fail && connection) throw new TypeError('offline');
      return fail ? Response.json({}, { status: 503 }) : Response.json(scenario.response());
    } });
    await waitFor(() => control(app, 'button', 'Retry'));
    assert.ok(app.container.textContent.includes(connection ? 'Please check your network connection.' : scenario.error));
    assert.equal(app.container.textContent.includes('Unable to connect'), connection);
    if (scenario.route === '/section/ideas') {
      assert.equal(app.container.textContent.includes(suggestionCopyFor('en').empty), false);
    }
    fail = false;
    await click(control(app, 'button', 'Retry'));
    await waitFor(() => app.container.textContent.includes(scenario.content));
    assert.equal(app.container.textContent.includes('Unable to connect'), false);
  });
}
