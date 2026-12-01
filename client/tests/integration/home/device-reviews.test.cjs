// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 리뷰를 홈의 리뷰 대기 목록에서 빼고 기기 저장 목록으로 분리하는지 검증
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

test('기기에 저장한 리뷰는 서버 목록과 무관하게 기기 저장 목록에 두고 리뷰 대기 목록에서는 뺀다', async t => {
  const { response, draft } = completionFixture();
  const detail = toMealDetail(response);
  const review = reviewFromDraft(draft, toLegacyMeal(detail));
  const missingDetail = { ...detail, id: '30', foods: detail.foods.map(food => ({ ...food, mealId: '30' })) };
  await saveDeviceReview({ review: { ...review, mealId: '30' }, detail: missingDetail });
  await saveDeviceReview({ review, detail });
  // 다른 기기에서 이미 리뷰한 식사(10)와 서버 목록에 없는 식사(30)도 이 기기의 미전송 리뷰로 남긴다.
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
  await waitFor(() => !app.current.loading && app.current.deviceReviews.length === 2);
  assert.deepEqual(app.current.deviceReviews, [missingDetail, detail], '저장할 때 보관한 식사 상세를 저장 순서대로 표시한다');
  assert.deepEqual(app.current.pendingMeals, [toMealDetail(second)]);
  listed = [complete, second];
  await act(async () => { await app.current.refresh(); });
  await waitFor(() => app.current.refreshing === false);
  assert.deepEqual(app.current.deviceReviews.map(meal => meal.id), ['30', '10']);
  assert.deepEqual(app.current.pendingMeals.map(meal => meal.id), ['20']);
});
