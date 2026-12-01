// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 저장 완료 화면·연결 Alert 생략·복원·수동 제출·재연결 실패와 계정 격리 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act, failNextWrite } = require('../../helpers/meal-checkin-screen.cjs');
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
const deviceCard = app => [...app.container.querySelectorAll('[role="button"]')]
  .find(node => node.getAttribute('aria-label')?.includes('Submit check-in'));
async function saveOffline(app) {
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Submit check-in'));
  assert.equal(app.pathname, '/meal-checkin');
}
function recordNotices(t) {
  const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
  const notices = [];
  t.after(subscribeRequestFailures(kind => notices.push(kind)));
  return notices;
}

for (const afterMealIntent of [false, true]) test(`오프라인 최종 저장은 기기 전용 완료 화면으로 이동한다 (식후 리뷰 진입: ${afterMealIntent})`, async t => {
  const { app, draft, server } = await setup(t);
  const notices = recordNotices(t);
  if (afterMealIntent) await act(async () => router.setParams({ intent: 'after-meal' }));
  await saveOffline(app);
  assert.deepEqual(notices, [], '기기 저장 완료 화면이 안내하므로 연결 Alert를 띄우지 않는다');
  const [meal] = await readMeals('1');
  assert.equal(meal.pendingUpload, true);
  assert.deepEqual(meal.photo, draft.photo);
  assert.deepEqual(meal.foods, draft.foods);
  assert.deepEqual(meal.suggestionLinks, draft.suggestionLinks);
  assert.equal(await readMealDraft('1'), null);
  assert.equal(app.client.getQueryData(suggestionKey('1', '31')).status, 'saved');
  assert.equal(server.writes, 1);
  assert.equal(app.container.textContent.includes('Check-in saved'), false);
  assert.ok(app.container.textContent.includes('This check-in is stored on this device only.'));
  assert.ok(app.container.textContent.includes('Carrot rice'));
  assert.equal(new URLSearchParams(window.location.search).get('localMealId'), meal.id);
  assert.equal(router.canGoBack(), false, '입력 화면은 replace로 교체해 뒤로가기 이력에 남기지 않는다');
  assert.equal(app.container.textContent.includes('Add after-meal review'), false);
  await click(control(app, 'button', 'Home'));
  await waitFor(() => app.pathname === '/home' && deviceCard(app));
  assert.equal(server.writes, 1);
  await clearSession();
  assert.equal((await readMeals('1')).length, 1);
  assert.deepEqual(await readMeals('2'), []);
});

test('재시작과 연결 복구는 전송하지 않고 수동 제출만 서버에 저장하며 다른 초안을 보존한다', async t => {
  const { app, server, respond } = await setup(t);
  await saveOffline(app);
  await app.unmount();
  server.mode = 'online';
  const restarted = await mountMeal(t, { respond, initialPath: '/home' });
  await waitFor(() => deviceCard(restarted));
  assert.equal(server.writes, 1);
  const otherDraft = { ...newDraft('1'), id: 'other-draft', setting: 'school', step: 'photo' };
  await saveMealDraft(otherDraft);
  await click(deviceCard(restarted));
  await waitFor(() => control(restarted, 'button', 'Submit check-in'));
  assert.ok(restarted.container.textContent.includes('Carrot rice'));
  assert.equal(server.writes, 1);
  assert.equal([...restarted.container.querySelectorAll('[role="button"]')]
    .some(node => node.textContent.includes('Add after-meal review')), false);
  const submit = control(restarted, 'button', 'Submit check-in');
  await act(async () => { submit.click(); submit.click(); });
  await waitFor(() => restarted.container.textContent.includes('Check-in saved'));
  assert.equal(server.writes, 2);
  assert.deepEqual(server.bodies[1], expectedWrite({ linked: true, photo: completionPhoto }));
  await waitFor(async () => (await readMeals('1')).every(meal => !meal.pendingUpload));
  assert.equal((await readMealDraft('1')).id, otherDraft.id);
  await click(control(restarted, 'button', 'Add after-meal review'));
  await waitFor(() => restarted.pathname === '/after-meal-review');
});

test('기기 저장 실패는 입력을 유지하며 재시도 성공 후 기기 저장 완료 화면을 표시한다', async t => {
  const { app, draft } = await setup(t);
  failNextWrite('nurturebites.meals.1.v1');
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.equal(app.pathname, '/meal-checkin');
  assert.ok(app.container.textContent.includes('Could not save this check-in on your device.'));
  assert.deepEqual(await readMeals('1'), []);
  assert.deepEqual((await readMealDraft('1')).foods, draft.foods);
  await click(control(app, 'button', 'Retry'));
  await waitFor(() => control(app, 'button', 'Submit check-in'));
  assert.equal(app.pathname, '/meal-checkin');
});

test('서버 입력 오류는 기기 최종 저장으로 우회하지 않고 초안을 유지한다', async t => {
  const { app, draft } = await setup(t, 'invalid');
  const notices = recordNotices(t);
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => control(app, 'button', 'Retry'));
  assert.deepEqual(notices, ['request'], '기기 저장으로 넘어가지 않는 서버 오류는 Alert로 한 번 알린다');
  assert.equal(app.pathname, '/meal-checkin');
  assert.equal(app.container.textContent.includes('Could not save this check-in on your device.'), false);
  assert.deepEqual(await readMeals('1'), []);
  assert.deepEqual((await readMealDraft('1')).foods, draft.foods);
});

for (const fromDevice of [false, true]) {
  test(`${fromDevice ? '기기 기록' : '입력 화면'}에서 중복 제출을 확인하면 안내 Alert 후 홈으로 이동한다`, async t => {
    let alert;
    t.mock.method(require('react-native-web').Alert, 'alert', (...args) => { alert = args; });
    const { app, server } = await setup(t, fromDevice ? 'lost-response' : 'duplicate');
    if (fromDevice) {
      await saveOffline(app);
      await waitFor(() => control(app, 'button', 'Submit check-in'));
      server.mode = 'duplicate';
    }
    await click(control(app, 'button', fromDevice ? 'Submit check-in' : 'Save check-in'));
    await waitFor(() => alert);
    assert.equal(alert[0], 'This meal has already been saved.');
    assert.equal(app.pathname, '/meal-checkin');
    await act(async () => alert[2][0].onPress());
    await waitFor(() => app.pathname === '/home');
    await waitFor(async () => (await readMeals('1')).every(meal => !meal.pendingUpload));
    assert.equal(deviceCard(app), undefined);
    assert.equal(server.writes, fromDevice ? 2 : 1);
  });
}


test('기기 기록 제출 중 다시 연결이 실패하면 Alert를 표시하고 제출 대기 기록을 유지한다', async t => {
  const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
  const { showRequestFailureAlert } = require('../../../src/components/showRequestFailureAlert.ts');
  const { app, draft, server } = await setup(t);
  await saveOffline(app);
  await waitFor(() => control(app, 'button', 'Submit check-in'));
  let alert;
  t.mock.method(require('react-native-web').Alert, 'alert', (...args) => { alert = args; });
  const unsubscribe = subscribeRequestFailures(kind => showRequestFailureAlert('en', kind));
  t.after(() => { unsubscribe(); alert?.[2][0].onPress(); });
  await click(control(app, 'button', 'Submit check-in'));
  await waitFor(() => alert && control(app, 'button', 'Submit check-in').getAttribute('aria-disabled') !== 'true');
  assert.equal(alert[1], 'Please check your network connection.');
  assert.equal(app.pathname, '/meal-checkin');
  assert.equal(server.writes, 2);
  const [stored] = await readMeals('1');
  assert.equal(stored.pendingUpload, true);
  assert.deepEqual(stored.foods, draft.foods);
  await act(async () => alert[2][0].onPress());
  assert.equal(app.container.textContent.includes('Check-in saved'), false);
  assert.ok(control(app, 'button', 'Submit check-in'));
});
