// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 저장 추천의 메모리 연결·부재 안내·재시도 버튼 배치·제출 실패 시 초안 보존 검증
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Verify offline recovery with a separately prefilled recommendation food
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act } = require('../../helpers/meal-checkin-screen.cjs');
const { router } = require('expo-router');
const { completionDraft, completionResponse } = require('../../fixtures/meal-completion.cjs');
const { suggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { saveMealDraft, readMealDraft, readMeals } = require('../../../src/data/storage/mealStorage.ts');
const { checkinReferenceKeys } = require('../../../src/data/queries/checkinReferenceQueries.ts');

function mealSaveResponse(body, card) {
  const base = completionResponse({ single: true });
  return {
    ...base, ...body,
    foods: body.foods.map(({ ingredients, food_recommendation_ids: ids, ...food }, i) => ({
      ...base.foods[0], ...food, id: String(901 + i),
      ingredients: ingredients.map((ingredient, j) => ({
        ...ingredient, id: String(1000 + i * 100 + j), outcome: null, difficulty_reasons: [],
      })),
      recommendation_tries: ids.map((id, j) => ({
        id: String(2000 + i * 100 + j), food_recommendation_id: id, feedback: null,
        created_at: base.saved_at, updated_at: base.saved_at,
        recommendation: { what_to_try: card.what_to_try, why_this_may_help: card.why_this_may_help,
          serving_tip: card.preparation_method },
      })),
    })),
  };
}

function assertLinkedWrite(writes, original, card) {
  assert.equal(writes.length, 1);
  const { foods } = writes[0];
  assert.equal(foods.length, 2);
  const existing = foods.find(food => food.name === original.name);
  const suggested = foods.find(food => food.name === card.what_to_try);
  assert.ok(existing, 'existing food is kept');
  assert.ok(suggested, 'recommendation food is sent separately');
  assert.deepEqual(existing.ingredients.map(item => item.name), original.ingredients);
  assert.deepEqual(existing.food_recommendation_ids, []);
  assert.deepEqual(suggested.ingredients.map(item => item.name), card.ingredients);
  assert.deepEqual(suggested.food_recommendation_ids, [card.id]);
}

async function setup(t, { cached = false, http = false } = {}) {
  const source = completionDraft();
  const draft = { ...source, foods: source.foods.slice(0, 1) };
  await saveMealDraft(draft);
  let failing = !cached;
  const writes = [];
  const card = suggestionResponse({ status: 'SAVED', what_to_try: 'Potato mash' });
  const app = await mountMeal(t, { initialPath: '/home', respond(path, method, init) {
    if (path === '/api/v1/suggestions' && method === 'GET') {
      if (failing) {
        if (http) return Response.json({}, { status: 503 });
        throw new TypeError('offline');
      }
      return Response.json([card]);
    }
    if (path === '/api/v1/meals' && method === 'PUT') {
      const body = JSON.parse(init.body);
      writes.push(body);
      if (failing) throw new TypeError('offline');
      return Response.json(mealSaveResponse(body, card));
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
  return { app, draft, writes, key, card, reconnect: () => { failing = false; } };
}

for (const http of [false, true]) {
  test(`저장 추천 목록이 없고 ${http ? 'HTTP 오류' : '연결 실패'}이면 원인을 안내하고 입력 보존 후 재시도한다`, async t => {
    const { app, draft, writes, card, reconnect } = await setup(t, { http });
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
    await waitFor(() => !app.container.textContent.includes('Could not load saved suggestions.')
      && app.container.textContent.includes(card.what_to_try));
    assert.deepEqual(writes, []);
    await click(control(app, 'button', 'Save check-in'));
    await waitFor(() => app.container.textContent.includes('Check-in saved'));
    assertLinkedWrite(writes, draft.foods[0], card);
  });
}

test('메모리의 저장 추천은 재조회 연결 실패 후에도 체크인에 연결하며 초안으로 남고 Tried가 되지 않는다', async t => {
  const { app, draft, key, writes, card } = await setup(t, { cached: true });
  assert.equal(app.container.textContent.includes('Could not load saved suggestions.'), false);
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(app.pathname, '/meal-checkin');
  assert.ok(app.container.textContent.includes('Your entries are saved as a draft.'));
  assert.deepEqual(await readMeals('1'), []);
  const meal = await readMealDraft('1');
  assert.equal(meal.step, 'foods');
  const original = draft.foods[0];
  assert.equal(meal.foods.length, 2);
  assert.deepEqual(meal.foods.find(food => food.id === original.id), original);
  const suggested = meal.foods.find(food => food.name === card.what_to_try);
  assert.ok(suggested);
  assert.deepEqual(suggested.ingredients, card.ingredients);
  assert.deepEqual(meal.suggestionLinks.map(({ suggestionId, foodId }) => ({ suggestionId, foodId })),
    [{ suggestionId: card.id, foodId: suggested.id }]);
  assertLinkedWrite(writes, original, card);
  assert.equal(app.client.getQueryData(key)[0].status, 'saved');
});
