// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 오프라인 리뷰 기기 저장·연결 Alert 생략·재실행·수동 제출과 실패 복구 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act, failNextWrite } = require('../../helpers/meal-checkin-screen.cjs');
const { onlineManager } = require('@tanstack/react-query');
const { completionFixture } = require('../../fixtures/after-meal-completion.cjs');
const { expectedReview } = require('../../fixtures/after-meal-completion.cjs');
const { reviewResponse } = require('../../fixtures/server-meal.cjs');
const { toMealDetail } = require('../../../src/data/dto/mealDto.ts');
const { mealKeys } = require('../../../src/data/queries/mealQueryKeys.ts');
const { saveAfterMealDraft, readAfterMealDraft, readDeviceReviews } = require('../../../src/data/storage/afterMealReviewStorage.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { showRequestFailureAlert } = require('../../../src/components/showRequestFailureAlert.ts');

async function start(t, cached = true, step = 'difficulties') {
  const { response, draft } = completionFixture();
  draft.step = step;
  await saveAfterMealDraft(draft);
  const server = { offline: true, reads: 0, writes: 0, status: null, bodies: [] };
  const app = await mountMeal(t, { initialPath: '/home', meals: [response], respond: (path, method, init) => {
    if (path === '/api/v1/meals/10' && method === 'GET') {
      server.reads++;
      if (server.offline) throw new TypeError('offline');
      return Response.json(response);
    }
    if (path === '/api/v1/meals/10/review' && method === 'PUT') {
      server.writes++;
      server.bodies.push(JSON.parse(init.body));
      if (server.status) return Response.json({ error_code: 'FAILED' }, { status: server.status });
      if (server.offline) throw new TypeError('offline');
      return Response.json(reviewResponse(response, JSON.parse(init.body)));
    }
  } });
  const key = mealKeys.detail('1', '10');
  if (cached) {
    app.client.setQueryData(key, toMealDetail(response));
    await app.client.invalidateQueries({ queryKey: key, refetchType: 'none' });
  }
  const card = () => [...app.container.querySelectorAll('[role="button"]')]
    .find(node => node.textContent.includes('Lunch') && node.textContent.includes('Awaiting review'));
  await waitFor(card);
  onlineManager.setOnline(false);
  t.after(() => onlineManager.setOnline(true));
  await click(card());
  await waitFor(() => server.reads > 0 && app.client.getQueryState(key)?.status === 'error');
  return { app, server, draft };
}

test('상세 재조회가 실패해도 캐시로 리뷰를 열고 오프라인 초안을 저장한 뒤 홈으로 돌아간다', async t => {
  const { app, draft } = await start(t, true, 'outcomes');
  await waitFor(() => control(app, 'heading', 'What happened with each food item?'));
  assert.equal(app.container.textContent.includes('Could not restore this review'), false);
  const soup = control(app, 'slider', 'Soup');
  await click([...soup.parentElement.querySelectorAll('[role="radio"]')]
    .find(node => node.textContent === 'Tasted'));
  await click(control(app, 'button', 'Save & exit'));
  await waitFor(() => app.pathname === '/home');
  const stored = await readAfterMealDraft('1', '10');
  assert.equal(stored.step, 'outcomes');
  draft.outcomes[1].decision.confirmed = 'tasted';
  assert.deepEqual(stored.outcomes, draft.outcomes);
  assert.deepEqual(stored.difficultyInputs, draft.difficultyInputs);
});

test('오프라인 리뷰는 기기 완료 화면과 홈 대기 카드에 표시되고 명시적으로 제출해야 서버에 저장된다', async t => {
  const { app, server } = await start(t);
  await waitFor(() => control(app, 'heading', 'What made this food difficult?'));
  let alert;
  t.mock.method(require('react-native-web').Alert, 'alert', (...args) => { alert = args; });
  const unsubscribe = subscribeRequestFailures(kind => showRequestFailureAlert('en', kind));
  t.after(() => { unsubscribe(); alert?.[2][0].onPress(); });
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Submit review'));
  assert.equal(new URL(window.location.href).searchParams.get('mealId'), '10');
  assert.equal(new URL(window.location.href).searchParams.has('localReviewId'), false);
  assert.equal(alert, undefined, '기기 저장 완료 화면이 안내하므로 연결 Alert를 띄우지 않는다');
  assert.equal(server.writes, 1);
  assert.equal(app.pathname, '/after-meal-review');
  assert.equal((await readDeviceReviews('1')).length, 1);
  assert.ok(app.container.textContent.includes('This review is stored on this device only'));
  assert.equal(app.container.querySelector('[role="slider"]'), null);
  await click(control(app, 'button', 'Home'));
  await waitFor(() => app.pathname === '/home');
  const card = () => [...app.container.querySelectorAll('[role="button"]')]
    .find(node => node.textContent.includes('Submit review'));
  await waitFor(card);
  assert.ok(app.container.textContent.includes('Saved on this device'));
  assert.equal(app.container.textContent.includes('Awaiting review'), false, '기기에 저장한 리뷰는 리뷰 대기 구역에 남지 않는다');
  await click(card());
  await waitFor(() => control(app, 'button', 'Submit review'));
  await click(control(app, 'button', 'Submit review'));
  await waitFor(() => server.writes === 2 && alert && !control(app, 'button', 'Submit review').disabled);
  assert.equal(alert[1], 'Please check your network connection.', '화면이 바뀌지 않는 재제출 실패는 Alert로 알린다');
  await act(async () => alert[2][0].onPress());
  assert.equal((await readDeviceReviews('1')).length, 1);
  server.offline = false;
  await act(async () => { onlineManager.setOnline(true); await app.client.refetchQueries(); });
  assert.equal(server.writes, 2);
  assert.equal(app.container.textContent.includes('This Meal Review saved'), false);
  await click(control(app, 'button', 'Submit review'));
  await waitFor(() => app.container.textContent.includes('This Meal Review saved'));
  assert.ok(control(app, 'button', 'Back to Home'));
  assert.ok(control(app, 'button', 'Saved Suggestions'));
  await act(async () => { await app.client.refetchQueries(); });
  assert.ok(control(app, 'button', 'Saved Suggestions'));
  assert.equal(app.container.textContent.includes('What happened with each food item?'), false);
  assert.equal(server.writes, 3);
  assert.deepEqual(server.bodies, [expectedReview(), expectedReview(), expectedReview()]);
  assert.deepEqual(await readDeviceReviews('1'), []);
});

test('앱 재실행 후 서버 목록과 상세 없이도 기기 리뷰를 열고 편집 없이 제출한다', async t => {
  const { app } = await start(t);
  await waitFor(() => control(app, 'button', 'Continue'));
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Submit review'));
  await app.unmount();
  let writes = 0;
  const restarted = await mountMeal(t, { initialPath: '/home', respond: (path, method, init) => {
    if (path === '/api/v1/meals/10/review' && method === 'PUT') {
      writes++;
      assert.deepEqual(JSON.parse(init.body), expectedReview());
      return Response.json(reviewResponse(completionFixture().response, JSON.parse(init.body)));
    }
    if (path.startsWith('/api/v1/meals')) throw new TypeError('offline');
  } });
  const card = () => [...restarted.container.querySelectorAll('[role="button"]')]
    .find(node => node.textContent.includes('Submit review'));
  await waitFor(card);
  await click(card());
  await waitFor(() => control(restarted, 'button', 'Submit review'));
  assert.equal(new URL(window.location.href).searchParams.get('mealId'), '10');
  assert.equal(writes, 0);
  assert.equal(restarted.container.querySelector('[role="slider"]'), null);
  await click(control(restarted, 'button', 'Submit review'));
  await waitFor(() => restarted.container.textContent.includes('This Meal Review saved'));
  assert.ok(control(restarted, 'button', 'Saved Suggestions'));
  assert.ok(control(restarted, 'button', 'Back to Home'));
  assert.equal(writes, 1);
});

for (const status of [422, 503]) test(`리뷰 HTTP ${status} 오류는 기기 완료로 넘어가지 않고 입력과 초안을 보존한다`, async t => {
  const { app, server } = await start(t);
  server.status = status;
  await waitFor(() => control(app, 'button', 'Continue'));
  const before = await readAfterMealDraft('1', '10');
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.deepEqual(await readDeviceReviews('1'), []);
  assert.deepEqual(await readAfterMealDraft('1', '10'), before);
  assert.equal(app.container.textContent.includes('Retry continues'), false);
  await click(control(app, 'button', 'Go back'));
  await waitFor(() => control(app, 'heading', 'What made this food difficult?'));
  assert.ok(app.container.textContent.includes('Yellow'));
});

test('기기 쓰기 실패는 저장 공간 안내와 초안을 유지하고 Retry로 기기 저장을 다시 시도한다', async t => {
  const { app } = await start(t);
  await waitFor(() => control(app, 'button', 'Continue'));
  const before = await readAfterMealDraft('1', '10');
  failNextWrite('nurturebites.device-reviews.1.v1');
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.ok(app.container.textContent.includes('Free up storage'));
  assert.deepEqual(await readDeviceReviews('1'), []);
  assert.deepEqual(await readAfterMealDraft('1', '10'), before);
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => control(app, 'button', 'Submit review'));
  assert.equal((await readDeviceReviews('1')).length, 1);
});

test('서버 제출 후 기기 사본 정리가 실패해도 재조회와 연결 변경 뒤 기존 리뷰 완료 화면을 유지한다', async t => {
  const { app, server } = await start(t);
  await waitFor(() => control(app, 'button', 'Continue'));
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Submit review'));
  server.offline = false;
  failNextWrite('nurturebites.device-reviews.1.v1');
  await click(control(app, 'button', 'Submit review'));
  await waitFor(() => control(app, 'button', 'Saved Suggestions'));
  assert.ok(app.container.textContent.includes('This Meal Review saved'));
  assert.equal((await readDeviceReviews('1')).length, 1);
  await act(async () => { onlineManager.setOnline(true); await app.client.refetchQueries(); });
  assert.ok(control(app, 'button', 'Back to Home'));
  assert.ok(control(app, 'button', 'Saved Suggestions'));
  assert.equal(app.container.textContent.includes('Submit review'), false);
  assert.equal(app.container.textContent.includes('What happened with each food item?'), false);
  assert.equal(server.writes, 2);
});

test('캐시 상세가 없으면 초안 복원 오류 대신 연결 안내를 표시하고 재시도로 리뷰를 연다', async t => {
  const { app, server } = await start(t, false);
  await waitFor(() => control(app, 'heading', 'Unable to connect'));
  assert.equal(app.container.textContent.includes('Could not restore this review'), false);
  server.offline = false;
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => control(app, 'heading', 'What made this food difficult?'));
  assert.equal(server.writes, 0);
});
