// AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung
// Changed: 실제 체크인 화면의 Trying 해제·취소 및 저장 요청 검증
// AI-generated with GPT-6, 2026-11-22, reviewed by Haechan Jung
// Changed: Trying 상태와 음식 연결·해제·Undo 흐름 분리
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 저장 추천 응답의 음식 이름을 체크인 선택지 제목으로 지정
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: Try 진입 시 추천 음식 자동 추가·연결 흐름 검증
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook, waitFor, deferred } = require('../../helpers/react-harness.cjs');
const { mealResponse } = require('../../fixtures/server-meal.cjs');
const { suggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { values } = require('../../helpers/native-boundaries.cjs').nativeBoundaries(name => {
  if (name === 'react-native') return {
    ActivityIndicator: 'activity-indicator', Text: 'text',
    BackHandler: { addEventListener: () => ({ remove() {} }) },
  };
  if (name === 'react-native-safe-area-context') return { SafeAreaView: 'safe-area' };
  if (name === 'expo-router') return { router: { replace() {}, canGoBack: () => false } };
  if (name.endsWith('/mealPhotoPicker')) return { pickMealPhoto: async () => null, PhotoError: class extends Error {} };
  if (name.endsWith('/ProfileProvider')) return { useProfile: () => ({ profile: { id: '1', childName: 'Test' } }) };
  if (name.endsWith('/AppButton')) return { AppButton: 'app-button' };
  if (name === './MealCheckinView') return { MealCheckinView: 'meal-checkin-view' };
  if (name === './MealDraftResumeView') return { MealDraftResumeView: 'meal-draft-resume-view' };
});
const { MealCheckinScreen } = require('../../../src/features/meal-checkin/screens/MealCheckinScreen.tsx');
const { readMealDraft } = require('../../../src/data/storage/mealStorage.ts');
beforeEach(() => values.clear());
async function mountCheckin(t, { delaySuggestions = false } = {}) {
  // 체크인 선택지의 제목은 저장 추천의 음식 이름(what_to_try)이다.
  const suggestions = [suggestionResponse({ status: 'SAVED', what_to_try: 'Rice' })];
  const suggestionsGate = deferred();
  const requests = [];
  t.mock.method(global, 'fetch', async (url, init = {}) => {
    const path = new URL(url).pathname;
    if (path === '/api/v1/suggestions' && !init.method) {
      return Response.json(delaySuggestions ? await suggestionsGate.promise : suggestions);
    }
    if (path === '/api/v1/meals' && !init.method) return Response.json([mealResponse()]);
    assert.equal(path, '/api/v1/meals');
    assert.equal(init.method, 'PUT');
    const body = JSON.parse(init.body);
    requests.push(body);
    const response = mealResponse();
    return Response.json({
      ...response, meal_date: body.meal_date, meal_type: body.meal_type, setting: body.setting,
      foods: body.foods.map((food, index) => ({
        ...response.foods[0], id: String(index + 1), name: food.name,
      })),
    });
  });
  const harness = await renderHook(t, () => MealCheckinScreen({
    childId: '1', language: 'en', afterMealIntent: false, tryingSuggestionId: '31',
  }));
  await waitFor(() => !!harness.current.props.onEdit);
  await act(async () => {
    harness.current.props.onUpdate({ mealType: 'lunch', setting: 'home', mealDate: '2026-10-23' });
    harness.current.props.onGo('foods');
  });
  // 음식 목록 단계에서 추천 목록이 있으면 추천 음식이 자동으로 추가·연결된다.
  if (!delaySuggestions) await waitFor(() => harness.current.props.draft.suggestionLinks?.[0]?.suggestionId === '31');
  return { harness, requests, resolveSuggestions: () => suggestionsGate.resolve(suggestions) };
}
async function addFood(harness) {
  await act(async () => harness.current.props.onEdit());
  await act(async () => harness.current.props.onChangeFood({ name: 'Soup' }));
}
async function saveCheckin(harness) {
  await act(async () => harness.current.props.onConfirm());
  await waitFor(() => harness.current.props.draft.step === 'complete');
}

test('Try로 시작하면 추천 음식이 이름·재료와 함께 자동으로 추가·연결되고, 새 음식 편집창에는 추천이 채워지지 않는다', async t => {
  const { harness, requests } = await mountCheckin(t);
  const { foods, suggestionLinks } = harness.current.props.draft;
  assert.deepEqual(foods.map(food => [food.name, food.ingredients, food.confirmed]), [['Rice', ['Potato'], true]]);
  assert.deepEqual(suggestionLinks.map(link => [link.suggestionId, link.foodId]), [['31', foods[0].id]]);
  const stored = await readMealDraft('1');
  assert.deepEqual([stored.foods, stored.suggestionLinks], JSON.parse(JSON.stringify([foods, suggestionLinks])));
  await addFood(harness);
  assert.equal(harness.current.props.draft.editingSuggestionLink, null);
  await act(async () => harness.current.props.onSaveFood());
  assert.deepEqual(harness.current.props.draft.foods.map(food => food.name), ['Rice', 'Soup']);
  await saveCheckin(harness);
  assert.deepEqual(requests[0].foods.map(food => [food.name, food.food_recommendation_ids]),
    [['Rice', ['31']], ['Soup', []]]);
});

test('자동 추가된 추천 음식을 지우면 다시 추가되지 않고 Undo로 음식과 연결이 함께 복원된다', async t => {
  const { harness } = await mountCheckin(t);
  const food = harness.current.props.draft.foods[0];
  await act(async () => harness.current.props.onRemove(food.id));
  assert.deepEqual(harness.current.props.draft.foods, []);
  assert.deepEqual(harness.current.props.draft.suggestionLinks, []);
  await act(async () => harness.current.props.onGo('photo'));
  await act(async () => harness.current.props.onGo('foods'));
  assert.deepEqual(harness.current.props.draft.foods, []);
  await act(async () => harness.current.props.onUndoRemove());
  assert.deepEqual(harness.current.props.draft.foods, [food]);
  assert.deepEqual(harness.current.props.draft.suggestionLinks.map(link => [link.suggestionId, link.foodId]),
    [['31', food.id]]);
});

test('Trying을 해제하고 식사를 저장하면 자동 추가된 음식은 남고 추천 연결만 삭제되어 서버 요청에서도 제외된다', async t => {
  const { harness, requests } = await mountCheckin(t);
  assert.equal(harness.current.props.draft.suggestionLinks[0].suggestionId, '31');
  await act(async () => harness.current.props.tryingSuggestion.onToggle());
  assert.equal(harness.current.props.tryingSuggestion.checked, false);
  assert.deepEqual((await readMealDraft('1')).suggestionLinks, []);
  assert.deepEqual((await readMealDraft('1')).foods.map(food => food.name), ['Rice']);
  await saveCheckin(harness);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].foods.map(food => [food.name, food.food_recommendation_ids]), [['Rice', []]]);
  assert.equal((await readMealDraft('1')).step, 'complete');
});

test('Trying을 해제하면 늦은 추천 응답에도 연결·음식이 생기지 않고, 다시 선택하면 추천 음식이 추가·연결된다', async t => {
  const { harness, resolveSuggestions } = await mountCheckin(t, { delaySuggestions: true });
  await addFood(harness);
  await act(async () => harness.current.props.tryingSuggestion.onToggle());
  await act(async () => resolveSuggestions());
  await waitFor(() => harness.current.props.suggestions.length === 1);
  assert.equal(harness.current.props.draft.editingSuggestionLink, null);
  await act(async () => harness.current.props.onCancelFood());
  assert.deepEqual(harness.current.props.draft.foods, []);
  await act(async () => harness.current.props.tryingSuggestion.onToggle());
  await waitFor(() => harness.current.props.draft.suggestionLinks?.[0]?.suggestionId === '31');
  assert.deepEqual(harness.current.props.draft.foods.map(food => food.name), ['Rice']);
  await act(async () => harness.current.props.tryingSuggestion.onToggle());
  assert.deepEqual((await readMealDraft('1')).suggestionLinks, []);
  assert.deepEqual((await readMealDraft('1')).foods.map(food => food.name), ['Rice']);
});

test('편집창의 추천 해제를 취소하면 연결을 유지하고 저장하면 Trying도 해제되어 식사 저장 요청에서 제외된다', async t => {
  const { harness, requests } = await mountCheckin(t);
  const food = harness.current.props.draft.foods[0];
  await act(async () => harness.current.props.onEdit(food));
  await act(async () => harness.current.props.suggestionLinking.onUnlink('31'));
  await act(async () => harness.current.props.onCancelFood());
  assert.equal(harness.current.props.tryingSuggestion.checked, true);
  assert.equal(harness.current.props.draft.suggestionLinks[0].suggestionId, '31');
  await act(async () => harness.current.props.onEdit(food));
  await act(async () => harness.current.props.suggestionLinking.onUnlink('31'));
  await act(async () => harness.current.props.onSaveFood());
  assert.equal(harness.current.props.tryingSuggestion.checked, false);
  await saveCheckin(harness);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].foods[0].food_recommendation_ids, []);
});

test('음식 카드에서 추천을 해제하면 Trying도 해제되고 다시 선택한 뒤 식사를 저장하면 추천이 연결된다', async t => {
  const { harness, requests } = await mountCheckin(t);
  await act(async () => harness.current.props.suggestionLinking.onUnlink('31'));
  assert.equal(harness.current.props.tryingSuggestion.checked, false);
  assert.deepEqual((await readMealDraft('1')).suggestionLinks, []);
  await act(async () => harness.current.props.tryingSuggestion.onToggle());
  await saveCheckin(harness);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].foods[0].food_recommendation_ids, ['31']);
});

test('음식 삭제 후 Trying을 해제하고 Undo를 누르면 음식만 복원되고 추천 연결은 없다', async t => {
  const { harness } = await mountCheckin(t);
  const food = harness.current.props.draft.foods[0];
  await act(async () => harness.current.props.onRemove(food.id));
  await act(async () => harness.current.props.tryingSuggestion.onToggle());
  await act(async () => harness.current.props.onUndoRemove());
  const stored = await readMealDraft('1');
  assert.deepEqual(stored.foods, [food]);
  assert.deepEqual(stored.suggestionLinks, []);
});
