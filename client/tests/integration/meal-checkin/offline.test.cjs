// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 저장 완료 화면·연결 Alert 생략·복원·수동 제출·재연결 실패와 계정 격리 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act, storage } = require('../../helpers/meal-checkin-screen.cjs');
const { completionDraft, completionPhoto, completionResponse, expectedWrite } = require('../../fixtures/meal-completion.cjs');
const { saveMealDraft, readMealDraft, readMeals } = require('../../../src/data/storage/mealStorage.ts');
const { clearSession } = require('../../../src/data/storage/authStorage.ts');
const { suggestionKey } = require('../../../src/data/queries/suggestionQueries.ts');
const { newDraft } = require('../../../src/features/meal-checkin/rules.ts');
const { router } = require('expo-router');

async function setup(t, mode = 'offline') {
  const draft = completionDraft({ photo: completionPhoto, linked: true });
  await saveMealDraft(draft);
  const server = { mode, writes: 0, bodies: [], meals: [] };
  const respond = async (path, method, init) => {
    if (path === '/api/v1/meals' && method === 'PUT') {
      server.writes++;
      server.bodies.push(JSON.parse(init.body));
      if (server.mode === 'offline') throw new TypeError('Network request failed');
      if (server.mode === 'invalid') return Response.json({ error_code: 'INVALID_MEAL' }, { status: 422 });
      const saved = { ...completionResponse({ linked: true, photo: completionPhoto }),
        ...(server.mode === 'duplicate' ? { already_saved: true } : {}) };
      if (!server.meals.some(meal => meal.id === saved.id)) server.meals.push(saved);
      if (server.mode === 'lost-response') {
        server.mode = 'duplicate';
        throw new TypeError('Response lost after saving');
      }
      return Response.json(saved);
    }
    if (path === '/api/v1/meals' && method === 'GET') return Response.json(server.meals);
    if (path === '/api/v1/meals/900') return Response.json(server.meals[0]);
  };
  const app = await mountMeal(t, { respond });
  app.client.setQueryData(suggestionKey('1', '31'), { id: '31', status: 'saved' });
  await click(control(app, 'button', 'Continue draft'));
  await waitFor(() => control(app, 'heading', 'Review food items'));
  return { app, draft, server, respond };
}
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');

for (const afterMealIntent of [false, true]) test(`오프라인 제출 실패는 마지막 단계 초안과 기존 실패 화면을 유지한다 (식후 리뷰 진입: ${afterMealIntent})`, async t => {
  const { app, draft, server } = await setup(t);
  if (afterMealIntent) await act(async () => router.setParams({ intent: 'after-meal' }));
  const notices = [];
  t.after(subscribeRequestFailures(kind => notices.push(kind)));
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(app.pathname, '/meal-checkin');
  assert.equal(notices.length, 1);
  assert.equal(server.writes, 1);
  assert.deepEqual(await readMeals('1'), []);
  assert.deepEqual(await readMealDraft('1'), draft);
  assert.ok(app.container.textContent.includes('Your entries are saved as a draft.'));
  assert.equal(app.container.textContent.includes('Saved on this device'), false);
  assert.equal(app.client.getQueryData(suggestionKey('1', '31')).status, 'saved');
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => server.writes === 2 && control(app, 'button', 'Retry'));
  assert.equal(notices.length, 2);
  await click(control(app, 'button', 'Save & exit'));
  await waitFor(() => app.pathname === '/home');
  assert.equal(app.container.textContent.includes('Saved on this device'), false);
  assert.deepEqual(await readMealDraft('1'), draft);
});

test('앱 재실행 후 마지막 단계 초안을 재개하고 기존 저장 버튼으로 제출한다', async t => {
  const { app, draft, server, respond } = await setup(t);
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  await app.unmount();
  const restarted = await mountMeal(t, { respond });
  await click(control(restarted, 'button', 'Continue draft'));
  await waitFor(() => control(restarted, 'heading', 'Review food items'));
  assert.equal(server.writes, 1);
  assert.deepEqual((await readMealDraft('1')).foods, draft.foods);
  server.mode = 'online';
  await click(control(restarted, 'button', 'Save check-in'));
  await waitFor(() => restarted.container.textContent.includes('Check-in saved'));
  assert.deepEqual(server.bodies[1], expectedWrite({ linked: true, photo: completionPhoto }));
  await waitFor(async () => (await readMealDraft('1')).step === 'complete');
});

test('초안 저장도 실패하면 저장됐다고 안내하지 않고 현재 입력에서 다시 시도한다', async t => {
  const { app, draft, server } = await setup(t);
  const setItem = storage.setItem.bind(storage);
  const failingWrite = t.mock.method(storage, 'setItem', async (key, value) => {
    if (key === 'nurturebites.meal-draft.1.v1') throw new Error('Disk full');
    return setItem(key, value);
  });
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(app.container.textContent.includes('Your entries are saved as a draft.'), false);
  assert.ok(app.container.textContent.includes('Your entries are still here.'));
  assert.deepEqual((await readMealDraft('1')).foods, draft.foods);
  failingWrite.mock.restore();
  server.mode = 'online';
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => app.container.textContent.includes('Check-in saved'));
});

test('서버 입력 오류는 실패 안내를 한 번 보내고 초안을 유지한다', async t => {
  const { app, draft } = await setup(t, 'invalid');
  const notices = [];
  t.after(subscribeRequestFailures(kind => notices.push(kind)));
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(notices.length, 1);
  assert.deepEqual(await readMeals('1'), []);
  assert.deepEqual(await readMealDraft('1'), draft);
});

for (const lostResponse of [false, true]) test(`중복 응답은 안내 후 홈으로 이동한다 (응답 유실 후 재시도: ${lostResponse})`, async t => {
  const { app, server } = await setup(t, lostResponse ? 'lost-response' : 'duplicate');
  let alert;
  t.mock.method(require('react-native-web').Alert, 'alert', (...args) => { alert = args; });
  await click(control(app, 'button', 'Save check-in'));
  if (lostResponse) {
    await waitFor(() => control(app, 'button', 'Retry'));
    assert.equal((await readMealDraft('1')).step, 'foods');
    await click(control(app, 'button', 'Retry'));
  }
  await waitFor(() => alert);
  assert.equal(alert[0], 'This meal has already been saved.');
  await act(async () => alert[2][0].onPress());
  await waitFor(() => app.pathname === '/home');
  await waitFor(async () => (await readMealDraft('1')).step === 'complete');
  assert.equal(server.meals.length, 1);
});
