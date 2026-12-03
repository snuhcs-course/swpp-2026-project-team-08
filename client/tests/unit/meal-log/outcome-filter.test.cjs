// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 음식 결과 기준 식사 기록 필터의 규칙과 상태 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook } = require('../../helpers/react-harness.cjs');
const { mockModules } = require('../../helpers/mock-modules.cjs');

function meal(id, foods, review) {
  return {
    id, userId: '1', mealDate: `2026-10-1${id}`, mealType: 'lunch', setting: 'home',
    beforePhotoUri: null, afterPhotoUri: null, savedAt: `2026-10-1${id}T12:00:00Z`,
    foods: foods.map(([foodId, name, ingredient]) => ({ id: foodId, mealId: id, name, cookingMethod: null,
      servingNote: null, acceptance: null, ingredients: ingredient ? [{ id: `${foodId}-i`, name: ingredient }] : [] })),
    review, suggestionLinks: [],
  };
}
const result = (foodId, outcome) => ({ foodId, outcome, difficulties: [] });
// 1: 밥 먹음·국 손대지 않음, 2: 달걀 맛봄(재료 당근은 손대지 않음), 3: 리뷰 전, 4: 결과 미응답
const meals = [
  meal('1', [['11', 'Rice'], ['12', 'Soup']], { foodResults: [result('11', 'eaten'), result('12', 'untouched')], ingredientResults: [] }),
  meal('2', [['21', 'Egg roll', 'Carrot']], { foodResults: [result('21', 'tasted')],
    ingredientResults: [{ foodId: '21', ingredientId: '21-i', outcome: 'untouched', difficulties: [] }] }),
  meal('3', [['31', 'Rice']], null),
  meal('4', [['41', 'Noodles']], { foodResults: [result('41', null)], ingredientResults: [] }),
];
const list = { data: meals, isPending: false, isError: false, isFetching: false, refetch: async () => {} };
const draft = { data: null, refetch: async () => {} };
mockModules(name => {
  if (name.endsWith('/data/queries/mealLogQueries')) return { useMealList: () => list };
  if (name.endsWith('/data/queries/mealQueries')) return { useMealDraft: () => draft };
  return undefined;
});
const { filterMealDetails } = require('../../../src/features/meal-log/rules.ts');
const { useMealLog } = require('../../../src/features/meal-log/hooks/useMealLog.ts');
const ids = (items) => items.map((item) => item.id).sort();

test('결과를 고르지 않으면 리뷰 여부와 관계없이 모든 식사를 반환한다', () => {
  assert.deepEqual(ids(filterMealDetails(meals, '', false)), ['1', '2', '3', '4']);
  assert.deepEqual(ids(filterMealDetails(meals, '', false, [])), ['1', '2', '3', '4']);
});

test('고른 결과가 기록된 음식이 하나라도 있는 리뷰한 식사만 반환하고 리뷰 전·미응답 식사는 제외한다', () => {
  assert.deepEqual(ids(filterMealDetails(meals, '', false, ['eaten'])), ['1']);
  assert.deepEqual(ids(filterMealDetails(meals, '', false, ['tasted'])), ['2']);
  assert.deepEqual(ids(filterMealDetails(meals, '', false, ['unclear'])), []);
});

test('재료의 결과는 보지 않아 음식 결과가 다른 식사는 포함하지 않는다', () => {
  assert.deepEqual(ids(filterMealDetails(meals, '', false, ['untouched'])), ['1']);
});

test('결과를 여러 개 고르면 그중 하나라도 해당하는 식사를 반환하고 검색어와 함께 적용한다', () => {
  assert.deepEqual(ids(filterMealDetails(meals, '', false, ['tasted', 'untouched'])), ['1', '2']);
  assert.deepEqual(ids(filterMealDetails(meals, 'carrot', false, ['tasted', 'untouched'])), ['2']);
  assert.deepEqual(ids(filterMealDetails(meals, 'rice', false, ['tasted'])), []);
});

test('결과 칩을 누르면 선택이 켜지고 다시 누르면 꺼지며 목록에 바로 반영된다', async t => {
  const hook = await renderHook(t, () => useMealLog('1'));
  assert.deepEqual(hook.current.outcomes, []);
  assert.deepEqual(ids(hook.current.meals), ['1', '2', '3', '4']);
  await act(async () => hook.current.toggleOutcome('untouched'));
  assert.deepEqual(hook.current.outcomes, ['untouched']);
  assert.deepEqual(ids(hook.current.meals), ['1']);
  await act(async () => hook.current.toggleOutcome('tasted'));
  assert.deepEqual(hook.current.outcomes, ['untouched', 'tasted']);
  assert.deepEqual(ids(hook.current.meals), ['1', '2']);
  await act(async () => hook.current.toggleOutcome('untouched'));
  assert.deepEqual(hook.current.outcomes, ['tasted']);
  assert.deepEqual(ids(hook.current.meals), ['2']);
});

test('결과 필터와 리뷰 전 필터는 함께 켜지지 않고 나중에 켠 쪽만 남는다', async t => {
  const hook = await renderHook(t, () => useMealLog('1'));
  await act(async () => hook.current.toggleOutcome('eaten'));
  await act(async () => hook.current.toggleUnreviewedOnly());
  assert.equal(hook.current.unreviewedOnly, true);
  assert.deepEqual(hook.current.outcomes, []);
  assert.deepEqual(ids(hook.current.meals), ['3']);
  await act(async () => hook.current.toggleOutcome('eaten'));
  assert.equal(hook.current.unreviewedOnly, false);
  assert.deepEqual(hook.current.outcomes, ['eaten']);
  assert.deepEqual(ids(hook.current.meals), ['1']);
});

test('결과 필터를 한 번에 해제하면 모든 식사가 다시 표시된다', async t => {
  const hook = await renderHook(t, () => useMealLog('1'));
  await act(async () => hook.current.toggleOutcome('eaten'));
  await act(async () => hook.current.toggleOutcome('tasted'));
  await act(async () => hook.current.clearOutcomes());
  assert.deepEqual(hook.current.outcomes, []);
  assert.deepEqual(ids(hook.current.meals), ['1', '2', '3', '4']);
});

test('결과 필터는 선택한 날짜 안에서 적용된다', async t => {
  const hook = await renderHook(t, () => useMealLog('1', '2026-10-12'));
  await act(async () => hook.current.toggleOutcome('eaten'));
  assert.deepEqual(ids(hook.current.meals), []);
  await act(async () => hook.current.toggleOutcome('tasted'));
  assert.deepEqual(ids(hook.current.meals), ['2']);
});
