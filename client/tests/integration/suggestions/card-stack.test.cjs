// AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
// Changed: 추천 세 장 스택에서 카드를 넘겨 보고 카드별로 결정하는 흐름 검증

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act, deferred } = require('../../helpers/meal-checkin-screen.cjs');
const { homeSuggestionResponse } = require('../../fixtures/server-suggestion.cjs');

const cards = () => ['31', '32', '33'].map((id, index) =>
  homeSuggestionResponse({ id, what_to_try: `Food ${index + 1}` }));
const slot = (app, index) => ({ container: app.container.querySelector(`[data-testid="suggestion-stack-card-${index}"]`) });
const isFront = (app, index) => slot(app, index).container.getAttribute('aria-hidden') !== 'true';
const footerHidden = app => control(app, 'button', 'Save suggestion').getAttribute('aria-disabled') === 'true';

async function mountStack(t, respond = () => undefined) {
  const decisions = [];
  const app = await mountMeal(t, { initialPath: '/recommendation', respond(path, method, init) {
    const custom = respond(path, method, init);
    if (custom) return custom;
    if (path === '/api/v1/suggestions/batch' && method === 'POST') return Response.json(cards());
    if (path.endsWith('/decision')) {
      const id = path.split('/')[4];
      const card = cards().find(item => item.id === id) ?? homeSuggestionResponse({ id });
      decisions.push([id, method, method === 'PUT' ? JSON.parse(init.body).status : 'PENDING']);
      return Response.json(method === 'PUT' ? { ...card, ...JSON.parse(init.body) } : card);
    }
  } });
  await waitFor(() => slot(app, 2).container?.textContent.includes('Food 3'));
  return { app, decisions };
}
async function show(app, index) {
  await click(control(app, 'button', `Show suggestion ${index + 1} of 3`));
  await waitFor(() => isFront(app, index));
}

test('세 장이 자리 표시와 함께 스택에 놓이고 맨 위 카드만 조작할 수 있다', async t => {
  const { app } = await mountStack(t);
  for (const index of [0, 1, 2]) {
    assert.ok(slot(app, index).container.textContent.includes(`${index + 1} of 3`));
    assert.ok(slot(app, index).container.textContent.includes(`Food ${index + 1}`));
  }
  assert.deepEqual([0, 1, 2].map(index => isFront(app, index)), [true, false, false]);
  // 뒤에 있는 카드의 버튼은 누를 수 없고, 자리마다 그 카드를 올리는 버튼이 있다.
  for (const index of [0, 1, 2]) assert.ok(control(app, 'button', `Show suggestion ${index + 1} of 3`));
  const buttons = index => [...slot(app, index).container.querySelectorAll('[role="button"]')];
  assert.ok(buttons(0).length > 0 && buttons(0).every(node => node.getAttribute('aria-disabled') !== 'true'));
  for (const index of [1, 2]) assert.ok(buttons(index).every(node => node.getAttribute('aria-disabled') === 'true'));
});

test('다른 카드를 맨 위로 올리면 하단 버튼이 그 카드에 적용되고, 결정한 카드는 스택에 남는다', async t => {
  const { app, decisions } = await mountStack(t);
  await show(app, 1);
  await click(control(app, 'button', 'Save suggestion'));
  await waitFor(() => slot(app, 1).container.textContent.includes('Suggestion saved'));
  assert.deepEqual(decisions, [['32', 'PUT', 'SAVED']]);
  assert.ok(slot(app, 1).container.textContent.includes('Food 2'));
  // 결정한 카드가 맨 위일 때는 하단 버튼을 쓸 수 없다.
  assert.equal(footerHidden(app), true);
  await show(app, 2);
  assert.equal(footerHidden(app), false);
  await click(control(app, 'button', 'Dismiss suggestion'));
  await click(control(slot(app, 2), 'button', 'Skip'));
  await waitFor(() => slot(app, 2).container.textContent.includes('Suggestion dismissed'));
  await show(app, 0);
  assert.equal(footerHidden(app), false);
  assert.ok(slot(app, 0).container.textContent.includes('What to try'));
  assert.deepEqual(decisions, [['32', 'PUT', 'SAVED'], ['33', 'PUT', 'DISMISSED']]);
  // 넘겨 보는 동안 묶음을 다시 받지 않고, 결정한 카드는 돌아가도 그대로다.
  await show(app, 1);
  assert.ok(slot(app, 1).container.textContent.includes('Suggestion saved'));
  await click(control(slot(app, 1), 'button', '↶ Undo'));
  await waitFor(() => slot(app, 1).container.textContent.includes('What to try') && !footerHidden(app));
  assert.deepEqual(decisions.at(-1), ['32', 'DELETE', 'PENDING']);
});

test('한 카드를 재생성하는 동안 다른 카드를 넘겨 보고 결정할 수 있다', async t => {
  const replacement = deferred();
  const { app, decisions } = await mountStack(t, (path, method) => {
    if (path === '/api/v1/suggestions' && method === 'POST') return replacement.promise;
  });
  await click(control(app, 'button', 'Save suggestion'));
  await waitFor(() => control(slot(app, 0), 'button', 'Regenerate'));
  await click(control(slot(app, 0), 'button', 'Regenerate'));
  await waitFor(() => slot(app, 0).container.textContent.includes('Finding a next step'));
  await show(app, 1);
  await click(control(app, 'button', 'Save suggestion'));
  await waitFor(() => slot(app, 1).container.textContent.includes('Suggestion saved'));
  assert.deepEqual(decisions, [['31', 'PUT', 'SAVED'], ['32', 'PUT', 'SAVED']]);
  await act(async () => replacement.resolve(Response.json(homeSuggestionResponse({ id: '34', what_to_try: 'Corn' }))));
  await waitFor(() => slot(app, 0).container.textContent.includes('Corn'));
  assert.ok(slot(app, 0).container.textContent.includes('1 of 3'));
  assert.ok(slot(app, 1).container.textContent.includes('Suggestion saved'));
  assert.ok(slot(app, 2).container.textContent.includes('Food 3'));
  // 새 카드를 받는 동안 맨 위 카드는 바뀌지 않는다.
  assert.deepEqual([0, 1, 2].map(index => isFront(app, index)), [false, true, false]);
});

test('제외 이유를 고르는 중에 뒤로가기를 누르면 그 카드만 원래 면으로 돌아가고, 다시 누르면 홈으로 나간다', async t => {
  const { app, decisions } = await mountStack(t);
  await click(control(app, 'button', 'Dismiss suggestion'));
  assert.ok(slot(app, 0).container.textContent.includes('What does not work for you?'));
  await click(control(app, 'button', 'Back'));
  await waitFor(() => slot(app, 0).container.textContent.includes('What to try'));
  assert.equal(app.pathname, '/recommendation');
  assert.deepEqual(decisions, []);
  await click(control(app, 'button', 'Back to Home'));
  await waitFor(() => app.pathname === '/home');
});

test('다른 카드를 저장해 둔 채 두 번째 카드에서 Use now를 눌렀다 돌아오면 그 카드만 결정 전으로 돌아온다', async t => {
  const { app, decisions } = await mountStack(t);
  await click(control(app, 'button', 'Save suggestion'));
  await waitFor(() => slot(app, 0).container.textContent.includes('Suggestion saved'));
  await show(app, 1);
  await click(control(app, 'button', 'Use now'));
  await waitFor(() => app.pathname === '/meal-checkin');
  await click(control(app, 'button', 'Go back'));
  await waitFor(() => app.pathname === '/recommendation'
    && control(app, 'button', 'Use now').getAttribute('aria-disabled') !== 'true');
  // 돌아와도 보던 카드가 맨 위에 있고, 먼저 저장한 카드의 결정은 그대로다.
  assert.deepEqual([0, 1, 2].map(index => isFront(app, index)), [false, true, false]);
  assert.ok(slot(app, 1).container.textContent.includes('What to try'));
  assert.ok(!slot(app, 1).container.textContent.includes('Suggestion saved'));
  assert.ok(slot(app, 0).container.textContent.includes('Suggestion saved'));
  assert.deepEqual(decisions, [['31', 'PUT', 'SAVED'], ['32', 'PUT', 'SAVED'], ['32', 'DELETE', 'PENDING']]);
});

