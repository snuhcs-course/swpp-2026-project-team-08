// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 리뷰가 있는 홈 대기 식사의 서버 순서·상세 교체·누락 목록 보완 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook, waitFor } = require('../../helpers/react-harness.cjs');
require('../../helpers/native-boundaries.cjs').nativeBoundaries();
const { completionFixture, expectedReview } = require('../../fixtures/after-meal-completion.cjs');
const { reviewResponse } = require('../../fixtures/server-meal.cjs');
const { toMealDetail } = require('../../../src/data/dto/mealDto.ts');
const { toLegacyMeal } = require('../../../src/data/dto/mealLegacyDto.ts');
const { reviewFromDraft } = require('../../../src/features/after-meal-review/rules.ts');
const { saveDeviceReview } = require('../../../src/data/storage/afterMealReviewStorage.ts');
const { useHome } = require('../../../src/features/home/hooks/useHome.ts');

test('서버 순서대로 기기 리뷰 상세를 대체하고 서버에 없는 기기 리뷰만 끝에 표시한다', async t => {
  const { response, draft } = completionFixture();
  const detail = toMealDetail(response);
  const review = reviewFromDraft(draft, toLegacyMeal(detail));
  const missingDetail = { ...detail, id: '30', foods: detail.foods.map(food => ({ ...food, mealId: '30' })) };
  await saveDeviceReview({ review: { ...review, mealId: '30' }, detail: missingDetail });
  await saveDeviceReview({ review, detail });
  // 다른 기기에서 이미 리뷰한 식사도 이 기기의 미전송 리뷰 카드로 남긴다.
  const first = reviewResponse(response, expectedReview());
  first.foods[0].name = 'Server name';
  const second = { ...response, id: '20', foods: response.foods.map(food => ({ ...food, meal_id: '20' })) };
  const complete = { ...first, id: '40', foods: first.foods.map(food => ({ ...food, meal_id: '40' })) };
  let listed = [first, second, complete];
  t.mock.method(global, 'fetch', async url => {
    const path = new URL(url).pathname;
    if (path === '/api/v1/meals') return Response.json(listed);
    assert.equal(path, '/api/v1/suggestions');
    return Response.json([]);
  });
  const profile = { id: '1' };
  const app = await renderHook(t, () => useHome(profile));
  await waitFor(() => !app.current.loading && app.current.pendingMeals.length === 3);
  assert.deepEqual(app.current.pendingMeals.map(meal => meal.id), ['10', '20', '30']);
  assert.deepEqual(app.current.pendingMeals[0], detail);
  assert.deepEqual(app.current.pendingMeals[1], toMealDetail(second));
  assert.deepEqual([...app.current.deviceReviewMealIds].sort(), ['10', '30']);
  listed = [second, first, complete];
  await act(async () => { await app.current.refresh(); });
  await waitFor(() => app.current.pendingMeals[0].id === '20');
  assert.deepEqual(app.current.pendingMeals.map(meal => meal.id), ['20', '10', '30']);
});
