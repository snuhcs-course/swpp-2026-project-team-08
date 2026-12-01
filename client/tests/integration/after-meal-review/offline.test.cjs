// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 캐시 리뷰 진입·오프라인 초안·실패 안내와 자동 재제출 방지 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act } = require('../../helpers/meal-checkin-screen.cjs');
const { onlineManager } = require('@tanstack/react-query');
const { completionFixture } = require('../../fixtures/after-meal-completion.cjs');
const { toMealDetail } = require('../../../src/data/dto/mealDto.ts');
const { mealKeys } = require('../../../src/data/queries/mealQueryKeys.ts');
const { saveAfterMealDraft, readAfterMealDraft } = require('../../../src/data/storage/afterMealReviewStorage.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { showRequestFailureAlert } = require('../../../src/components/showRequestFailureAlert.ts');

async function start(t, cached = true, step = 'difficulties') {
  const { response, draft } = completionFixture();
  draft.step = step;
  await saveAfterMealDraft(draft);
  const server = { offline: true, reads: 0, writes: 0 };
  const app = await mountMeal(t, { initialPath: '/home', meals: [response], respond: (path, method) => {
    if (path === '/api/v1/meals/10' && method === 'GET') {
      server.reads++;
      if (server.offline) throw new TypeError('offline');
      return Response.json(response);
    }
    if (path === '/api/v1/meals/10/review' && method === 'PUT') {
      server.writes++;
      throw new TypeError('offline');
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

test('캐시 리뷰의 오프라인 최종 제출은 Alert와 입력을 유지하고 재연결해도 자동 제출하지 않는다', async t => {
  const { app, server } = await start(t);
  await waitFor(() => control(app, 'heading', 'What made this food difficult?'));
  const before = await readAfterMealDraft('1', '10');
  let alert;
  t.mock.method(require('react-native-web').Alert, 'alert', (...args) => { alert = args; });
  const unsubscribe = subscribeRequestFailures(kind => showRequestFailureAlert('en', kind));
  t.after(() => { unsubscribe(); alert?.[2][0].onPress(); });
  await click(control(app, 'button', 'Continue'));
  await waitFor(() => alert && control(app, 'button', 'Retry'));
  assert.equal(alert[1], 'Please check your network connection.');
  assert.equal(server.writes, 1);
  assert.equal(app.pathname, '/after-meal-review');
  assert.deepEqual(await readAfterMealDraft('1', '10'), before);
  await act(async () => alert[2][0].onPress());
  await click(control(app, 'button', 'Go back'));
  await waitFor(() => control(app, 'heading', 'What made this food difficult?'));
  assert.ok(app.container.textContent.includes('Yellow'));
  server.offline = false;
  await act(async () => { onlineManager.setOnline(true); await app.client.refetchQueries(); });
  assert.equal(server.writes, 1);
  assert.equal(app.container.textContent.includes('This Meal Review saved'), false);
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
