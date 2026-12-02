// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 저장 추천의 메모리 연결·부재 안내·재시도 버튼 배치·제출 실패 시 초안 보존 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act } = require('../../helpers/meal-checkin-screen.cjs');
const { router } = require('expo-router');
const { completionDraft, completionResponse } = require('../../fixtures/meal-completion.cjs');
const { suggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { saveMealDraft, readMealDraft, readMeals } = require('../../../src/data/storage/mealStorage.ts');
const { checkinReferenceKeys } = require('../../../src/data/queries/checkinReferenceQueries.ts');

async function setup(t, { cached = false, http = false } = {}) {
  const source = completionDraft();
  const draft = { ...source, foods: source.foods.slice(0, 1) };
  await saveMealDraft(draft);
  let failing = !cached;
  const writes = [];
  const card = suggestionResponse({ status: 'SAVED' });
  const app = await mountMeal(t, { initialPath: '/home', respond(path, method, init) {
    if (path === '/api/v1/suggestions' && method === 'GET') {
      if (failing) {
        if (http) return Response.json({}, { status: 503 });
        throw new TypeError('offline');
      }
      return Response.json([card]);
    }
    if (path === '/api/v1/meals' && method === 'PUT') {
      writes.push(JSON.parse(init.body));
      if (failing) throw new TypeError('offline');
      return Response.json(completionResponse({ linked: true, single: true }));
    }
  } });
  const key = checkinReferenceKeys.savedSuggestions('1');
  await waitFor(() => app.client.getQueryState(key)?.status === (cached ? 'success' : 'error'));
  failing = true;
  await act(async () => {
    await app.client.invalidateQueries({ queryKey: key });
    router.push({ pathname: '/meal-checkin', params: { tryingSuggestionId: card.id } });
  });
  await waitFor(() => control(app, 'button', 'Continue draft'));
  await click(control(app, 'button', 'Continue draft'));
  await waitFor(() => control(app, 'button', 'Save check-in'));
  return { app, draft, writes, key, reconnect: () => { failing = false; } };
}

for (const http of [false, true]) {
  test(`저장 추천 목록이 없고 ${http ? 'HTTP 오류' : '연결 실패'}이면 원인을 안내하고 입력 보존 후 재시도한다`, async t => {
    const { app, draft, writes, reconnect } = await setup(t, { http });
    await click(control(app, 'button', 'Save check-in'));
    await waitFor(() => app.container.textContent.includes('Could not load saved suggestions.'));
    const notice = [...app.container.querySelectorAll('[role="alert"]')]
      .find(node => node.textContent.includes('Could not load saved suggestions.'));
    assert.equal(window.getComputedStyle(notice).flexShrink, '1', '문구가 줄어들어 옆의 Retry 버튼이 화면 안에 남는다');
    assert.equal(app.container.textContent.includes('Please check your network connection.'), !http);
    assert.equal(app.container.textContent.includes('Could not save the meal.'), false);
    assert.deepEqual(writes, []);
    assert.deepEqual((await readMealDraft('1')).foods, draft.foods);
    reconnect();
    await click(control(app, 'button', 'Retry'));
    await waitFor(() => !app.container.textContent.includes('Could not load saved suggestions.'));
    await click(control(app, 'button', 'Save check-in'));
    await waitFor(() => app.container.textContent.includes('Check-in saved'));
    assert.deepEqual(writes[0].foods[0].food_recommendation_ids, ['31']);
  });
}

test('메모리의 저장 추천은 재조회 연결 실패 후에도 체크인에 연결하며 초안으로 남고 Tried가 되지 않는다', async t => {
  const { app, key, writes } = await setup(t, { cached: true });
  assert.equal(app.container.textContent.includes('Could not load saved suggestions.'), false);
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(app.pathname, '/meal-checkin');
  assert.ok(app.container.textContent.includes('Your entries are saved as a draft.'));
  assert.deepEqual(await readMeals('1'), []);
  const meal = await readMealDraft('1');
  assert.equal(meal.step, 'foods');
  assert.equal(meal.suggestionLinks[0].suggestionId, '31');
  assert.deepEqual(writes[0].foods[0].food_recommendation_ids, ['31']);
  assert.equal(app.client.getQueryData(key)[0].status, 'saved');
});
