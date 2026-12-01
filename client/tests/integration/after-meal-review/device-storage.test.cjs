// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 리뷰 저장 실패·입력 검증·불변 저장과 중복 제출 방지 검증
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook, waitFor, deferred } = require('../../helpers/react-harness.cjs');
const { values, storage, failNextWrite } = require('../../helpers/native-boundaries.cjs').nativeBoundaries(name =>
  name.endsWith('/mealPhotoPicker') ? {} : undefined);
const { completionFixture, expectedReview } = require('../../fixtures/after-meal-completion.cjs');
const { reviewResponse } = require('../../fixtures/server-meal.cjs');
const { toMealDetail } = require('../../../src/data/dto/mealDto.ts');
const { toLegacyMeal } = require('../../../src/data/dto/mealLegacyDto.ts');
const { reviewFromDraft } = require('../../../src/features/after-meal-review/rules.ts');
const { useDeviceReview } = require('../../../src/features/after-meal-review/hooks/useDeviceReview.ts');
const { useAfterMealReview } = require('../../../src/features/after-meal-review/hooks/useAfterMealReview.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { useSaveAfterMealReview } = require('../../../src/data/queries/afterMealReviewQueries.ts');
const { saveDeviceReview, readDeviceReviews, submitDeviceReview, deleteAfterMealReview } =
  require('../../../src/data/storage/afterMealReviewStorage.ts');
const { DeviceSaveError } = require('../../../src/data/storage/deviceSaveError.ts');
const key = 'nurturebites.device-reviews.1.v1';
function fixture() {
  const { response, draft } = completionFixture();
  const detail = toMealDetail(response);
  return { detail, review: reviewFromDraft(draft, toLegacyMeal(detail)) };
}
beforeEach(() => values.clear());

test('기기 리뷰 쓰기 실패만 저장 공간 오류로 구분하고 손상된 목록과 입력을 덮어쓰지 않는다', async t => {
  const value = fixture();
  failNextWrite(key);
  await assert.rejects(saveDeviceReview(value), DeviceSaveError);
  assert.deepEqual(await readDeviceReviews('1'), []);
  await assert.rejects(saveDeviceReview({ ...value, review: { ...value.review, childId: '2' } }),
    error => !(error instanceof DeviceSaveError));
  values.set(key, '{broken');
  await assert.rejects(saveDeviceReview(value), error => !(error instanceof DeviceSaveError));
  assert.equal(values.get(key), '{broken');
  values.clear();
  const getItem = storage.getItem.bind(storage);
  t.mock.method(storage, 'getItem', async name => {
    if (name === key) throw new Error('Read failed');
    return getItem(name);
  });
  await assert.rejects(saveDeviceReview(value), error => !(error instanceof DeviceSaveError));
});

test('저장된 기기 리뷰는 재저장으로 편집되지 않고 제출 정리 시 다른 식사의 리뷰는 보존된다', async () => {
  const first = fixture();
  const second = structuredClone(first);
  second.review.mealId = second.detail.id = '20';
  second.detail.foods.forEach(food => { food.mealId = '20'; });
  await Promise.all([saveDeviceReview(first), saveDeviceReview(second)]);
  const changed = structuredClone(first);
  changed.review.afterPhoto = null;
  assert.deepEqual(await saveDeviceReview(changed), first);
  await submitDeviceReview(first.review);
  assert.deepEqual(await readDeviceReviews('1'), [second]);
  await deleteAfterMealReview('1', '20');
  assert.deepEqual(await readDeviceReviews('1'), []);
});

test('오프라인 음식 추가·삭제는 연결 안내만 요청하고 식사·초안을 바꾸지 않는다', async t => {
  let offline = false;
  t.mock.method(global, 'fetch', async () => {
    if (offline) throw new TypeError('offline');
    return Response.json(completionFixture().response);
  });
  const profile = { id: '1' };
  const app = await renderHook(t, () => useAfterMealReview(profile, '10'));
  await waitFor(() => app.current.draft);
  const before = structuredClone(app.current.draft);
  const foods = structuredClone(app.current.meal.foods);
  const notices = [];
  const unsubscribe = subscribeRequestFailures(kind => notices.push(kind));
  t.after(unsubscribe);
  offline = true;
  await act(async () => app.current.editFood());
  await act(async () => app.current.changeFood({ name: 'Apple' }));
  await act(async () => app.current.saveFood());
  assert.equal(app.current.editingFood.name, 'Apple');
  await act(async () => app.current.removeFood('2'));
  assert.deepEqual(notices, ['connection', 'connection']);
  assert.deepEqual(app.current.draft, before);
  assert.deepEqual(app.current.meal.foods, foods);
  assert.equal(app.current.saveStatus, 'saved');
  assert.deepEqual(await readDeviceReviews('1'), []);
});

test('연결 실패 뒤 기기 쓰기도 실패하면 mutation은 완료가 아니며 입력 오류는 서버 요청하지 않는다', async t => {
  let writes = 0;
  t.mock.method(global, 'fetch', async () => { writes++; throw new TypeError('offline'); });
  const app = await renderHook(t, () => useSaveAfterMealReview());
  failNextWrite(key);
  await act(async () => assert.rejects(app.current.mutateAsync(fixture()), DeviceSaveError));
  await waitFor(() => app.current.isError);
  assert.deepEqual(await readDeviceReviews('1'), []);
  const invalid = fixture();
  invalid.review.outcomes = [];
  await act(async () => assert.rejects(app.current.mutateAsync(invalid)));
  assert.equal(writes, 1);
});

test('연속 제출은 한 번만 전송하고 서버 성공 후 기기 정리 실패가 서버 성공을 취소하지 않는다', async t => {
  await saveDeviceReview(fixture());
  const response = deferred();
  let writes = 0;
  t.mock.method(global, 'fetch', async (_url, init) => {
    writes++;
    assert.deepEqual(JSON.parse(init.body), expectedReview());
    await response.promise;
    return Response.json(reviewResponse(completionFixture().response, JSON.parse(init.body)));
  });
  const app = await renderHook(t, () => useDeviceReview('1', '10'));
  await waitFor(() => app.current.value);
  let first;
  await act(async () => { first = app.current.submit(); void app.current.submit(); });
  await waitFor(() => writes === 1);
  failNextWrite(key);
  await act(async () => { response.resolve(); await first; });
  await waitFor(() => app.current.submitted);
  assert.equal(app.current.saveError, false);
  assert.equal((await readDeviceReviews('1')).length, 1);
  await act(async () => app.current.submit());
  assert.equal(writes, 1);
});
