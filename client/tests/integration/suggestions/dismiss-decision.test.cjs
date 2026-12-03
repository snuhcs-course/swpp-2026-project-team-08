// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 추천 카드의 버튼 이름, 제외 사유와 완료 화면의 재생성·재시도·한도·홈 복귀 검증
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 재생성 요청 ID·일일 한도 검증 제거, 본문 없는 재생성과 저장 후 재생성 가능 확인
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 세 장 스택에서 맨 위 카드의 제외·재생성 검증

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act, deferred } = require('../../helpers/meal-checkin-screen.cjs');
const { homeSuggestionResponse } = require('../../fixtures/server-suggestion.cjs');

const BATCH = '/api/v1/suggestions/batch';
const cards = () => ['31', '32', '33'].map((id, index) =>
  homeSuggestionResponse({ id, what_to_try: `Food ${index + 1}` }));
// 스택의 한 자리. 그 자리 카드 안의 요소만 찾을 때 쓴다.
const slot = (app, index) => ({ container: app.container.querySelector(`[data-testid="suggestion-stack-card-${index}"]`) });

for (const [action, selectReason, expectedReasons] of [
  ['Skip', false, []],
  ['Skip', true, []],
  ['Done', true, ['DISLIKE']],
]) {
  test(`맨 위 추천 카드에서 사유 ${selectReason ? '선택' : '미선택'} 후 ${action}으로 제외하면 그 카드만 제외된다`, async t => {
    const decisions = [];
    const app = await mountMeal(t, { initialPath: '/recommendation', respond(path, method, init) {
      if (path === BATCH && method === 'POST') return Response.json(cards());
      if (path === '/api/v1/suggestions/31/decision' && method === 'PUT') {
        const decision = JSON.parse(init.body);
        decisions.push(decision);
        return Response.json(homeSuggestionResponse({ id: '31', what_to_try: 'Food 1', ...decision }));
      }
    } });
    await waitFor(() => slot(app, 0).container?.textContent.includes('Food 1'));
    await click(control(app, 'button', 'Dismiss suggestion'));
    const first = slot(app, 0);
    assert.equal(control(first, 'button', 'Done').getAttribute('aria-disabled'), 'true');
    if (selectReason) {
      await click(control(first, 'checkbox', 'My child dislikes this food or form'));
      assert.notEqual(control(first, 'button', 'Done').getAttribute('aria-disabled'), 'true');
    }
    await click(control(first, 'button', action));
    await waitFor(() => slot(app, 0).container.textContent.includes('Suggestion dismissed'));
    assert.deepEqual(decisions, [{ status: 'DISMISSED', dismiss_reasons: expectedReasons }]);
    assert.equal(slot(app, 0).container.textContent.includes('My child dislikes this food or form'), expectedReasons.length > 0);
    // 나머지 두 장은 결정 전 그대로 스택에 남는다.
    for (const [index, name] of [[1, 'Food 2'], [2, 'Food 3']]) {
      assert.ok(slot(app, index).container.textContent.includes(name));
      assert.ok(!slot(app, index).container.textContent.includes('Suggestion dismissed'));
    }
  });
}

test('재생성 응답을 잃으면 다시 시도해 그 자리에만 새 카드를 받고, 저장한 뒤에도 재생성할 수 있다', async t => {
  const requests = [];
  const pending = deferred();
  let batches = 0;
  const app = await mountMeal(t, { initialPath: '/recommendation', respond(path, method, init) {
    if (path === BATCH && method === 'POST') {
      batches += 1;
      return Response.json(cards());
    }
    if (path === '/api/v1/suggestions' && method === 'POST') {
      requests.push(init.body);
      if (requests.length === 1) return pending.promise;
      return Response.json(homeSuggestionResponse({ id: '34', what_to_try: 'Corn' }));
    }
    if (method === 'PUT' && path.endsWith('/decision')) {
      return Response.json(homeSuggestionResponse({ id: path.split('/')[4], ...JSON.parse(init.body) }));
    }
  } });
  await waitFor(() => slot(app, 0).container?.textContent.includes('Food 1'));
  assert.equal(control(app, 'button', 'Dismiss suggestion').textContent, 'Dismiss');
  assert.equal(control(app, 'button', 'Save suggestion').textContent, 'Save');
  await click(control(app, 'button', 'Dismiss suggestion'));
  await click(control(slot(app, 0), 'checkbox', 'My child dislikes this food or form'));
  await click(control(slot(app, 0), 'button', 'Done'));
  await waitFor(() => control(slot(app, 0), 'button', 'Regenerate'));
  const regenerate = control(slot(app, 0), 'button', 'Regenerate');
  await act(async () => { regenerate.click(); regenerate.click(); });
  assert.equal(requests.length, 1);
  await act(async () => pending.reject(new TypeError('Network request failed')));
  await waitFor(() => control(slot(app, 0), 'button', 'Retry'));
  assert.ok(slot(app, 0).container.textContent.includes('Suggestion dismissed'));
  await click(control(slot(app, 0), 'button', 'Retry'));
  await waitFor(() => slot(app, 0).container.textContent.includes('Corn')
    && control(app, 'button', 'Save suggestion').getAttribute('aria-disabled') !== 'true');
  // 재생성은 한 장 생성 요청을 본문 없이 보내고, 묶음은 다시 받지 않는다.
  assert.deepEqual(requests, [undefined, undefined]);
  assert.equal(batches, 1);
  assert.ok(slot(app, 1).container.textContent.includes('Food 2'));
  assert.ok(slot(app, 2).container.textContent.includes('Food 3'));
  await click(control(app, 'button', 'Save suggestion'));
  // 재생성 횟수 제한이 없으므로 저장한 뒤에도 재생성 버튼이 켜져 있다.
  await waitFor(() => control(slot(app, 0), 'button', 'Regenerate'));
  assert.notEqual(control(slot(app, 0), 'button', 'Regenerate').getAttribute('aria-disabled'), 'true');
  await click(control(app, 'button', 'Back to Home'));
  await waitFor(() => app.pathname === '/home');
  assert.equal(requests.length, 2);
  assert.equal(batches, 1);
});
