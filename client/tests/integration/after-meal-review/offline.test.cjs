// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 오프라인 리뷰 초안 보존·재개·재시도·캐시 복원 검증
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Use current review headings without changing offline assertions
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act, storage } = require('../../helpers/meal-checkin-screen.cjs');
const { onlineManager } = require('@tanstack/react-query');
const { completionFixture } = require('../../fixtures/after-meal-completion.cjs');
const { expectedReview } = require('../../fixtures/after-meal-completion.cjs');
const { reviewResponse } = require('../../fixtures/server-meal.cjs');
const { toMealDetail } = require('../../../src/data/dto/mealDto.ts');
const { mealKeys } = require('../../../src/data/queries/mealQueryKeys.ts');
const { saveAfterMealDraft, readAfterMealDraft } = require('../../../src/data/storage/afterMealReviewStorage.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');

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
  await waitFor(() => control(app, 'heading', 'Food Outcomes'));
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

test('오프라인 리뷰 제출 실패는 마지막 단계 초안을 유지하고 기존 홈 카드에서 재개한다', async t => {
  const { app, server } = await start(t);
  await waitFor(() => control(app, 'button', 'Continue'));
  // 재개 훅은 서버 분석값을 다시 사용하지 않도록 현재 입력을 manual로 정규화한다.
  const before = { ...await readAfterMealDraft('1', '10'), comparisonMethod: 'manual' };
  const notices = [];
  t.after(subscribeRequestFailures(kind => notices.push(kind)));
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(notices.length, 1);
  assert.equal(server.writes, 1);
  assert.equal(app.pathname, '/after-meal-review');
  assert.deepEqual(await readAfterMealDraft('1', '10'), before);
  assert.ok(app.container.textContent.includes('Your entries are saved as a draft.'));
  assert.equal(app.container.textContent.includes('Saved on this device'), false);
  assert.equal(app.container.textContent.includes('Retry continues'), false);
  await click(control(app, 'button', 'Save & exit'));
  await waitFor(() => app.pathname === '/home');
  const card = () => [...app.container.querySelectorAll('[role="button"]')]
    .find(node => node.textContent.includes('Lunch') && node.textContent.includes('Awaiting review'));
  await waitFor(card);
  assert.equal(app.container.textContent.includes('Saved on this device'), false);
  await click(card());
  await waitFor(() => control(app, 'heading', 'Difficulty Reasons'));
  assert.equal(server.writes, 1);
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => server.writes === 2 && control(app, 'button', 'Retry'));
  server.offline = false;
  await act(async () => onlineManager.setOnline(true));
  assert.equal(server.writes, 2);
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => app.container.textContent.includes('This Meal Review saved'));
  assert.equal(server.writes, 3);
  assert.deepEqual(server.bodies, [expectedReview(), expectedReview(), expectedReview()]);
  assert.equal((await readAfterMealDraft('1', '10')).step, 'complete');
});

test('앱 재실행 뒤 상세가 없으면 연결 안내를 표시하고 연결 복구 후 마지막 초안을 연다', async t => {
  const { app } = await start(t);
  await waitFor(() => control(app, 'button', 'Continue'));
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Retry'));
  const before = await readAfterMealDraft('1', '10');
  await app.unmount();
  let offline = true;
  let writes = 0;
  const { response } = completionFixture();
  const restarted = await mountMeal(t, { initialPath: '/home', meals: [response], respond: (path, method, init) => {
    if (path === '/api/v1/meals/10') {
      if (offline) throw new TypeError('offline');
      return Response.json(response);
    }
    if (path === '/api/v1/meals/10/review' && method === 'PUT') {
      writes++;
      return Response.json(reviewResponse(response, JSON.parse(init.body)));
    }
  } });
  const card = () => [...restarted.container.querySelectorAll('[role="button"]')]
    .find(node => node.textContent.includes('Lunch') && node.textContent.includes('Awaiting review'));
  await waitFor(card);
  await click(card());
  await waitFor(() => control(restarted, 'heading', 'Unable to connect'));
  assert.deepEqual(await readAfterMealDraft('1', '10'), before);
  offline = false;
  await click(control(restarted, 'button', 'Retry'));
  await waitFor(() => control(restarted, 'heading', 'Difficulty Reasons'));
  assert.equal(writes, 0);
  await click(control(restarted, 'button', 'Continue'));
  await waitFor(() => restarted.container.textContent.includes('This Meal Review saved'));
  assert.equal(writes, 1);
});

for (const status of [422, 503]) test(`리뷰 HTTP ${status} 오류는 초안을 보존하고 요청 실패를 한 번 안내한다`, async t => {
  const { app, server } = await start(t);
  server.status = status;
  await waitFor(() => control(app, 'button', 'Continue'));
  const before = { ...await readAfterMealDraft('1', '10'), comparisonMethod: 'manual' };
  const notices = [];
  t.after(subscribeRequestFailures(kind => notices.push(kind)));
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(notices.length, 1);
  assert.deepEqual(await readAfterMealDraft('1', '10'), before);
  await click(control(app, 'button', 'Go back'));
  await waitFor(() => control(app, 'heading', 'Difficulty Reasons'));
  assert.ok(app.container.textContent.includes('Yellow'));
});

test('리뷰 초안 저장도 실패하면 저장됐다고 안내하지 않고 입력을 유지한다', async t => {
  const { app, server } = await start(t);
  await waitFor(() => control(app, 'button', 'Continue'));
  const setItem = storage.setItem.bind(storage);
  const failingWrite = t.mock.method(storage, 'setItem', async (key, value) => {
    if (key === 'nurturebites.after-meal.1.10.draft.v1') throw new Error('Disk full');
    return setItem(key, value);
  });
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(app.container.textContent.includes('Your entries are saved as a draft.'), false);
  assert.ok(app.container.textContent.includes('Your entries are still here.'));
  failingWrite.mock.restore();
  server.offline = false;
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => app.container.textContent.includes('This Meal Review saved'));
});

test('캐시 상세가 없으면 초안 복원 오류 대신 연결 안내를 표시하고 재시도로 리뷰를 연다', async t => {
  const { app, server } = await start(t, false);
  await waitFor(() => control(app, 'heading', 'Unable to connect'));
  assert.equal(app.container.textContent.includes('Could not restore this review'), false);
  server.offline = false;
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => control(app, 'heading', 'Difficulty Reasons'));
  assert.equal(server.writes, 0);
});
