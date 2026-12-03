// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: Use now 저장·재시도와 체크인 취소·저장 후 되돌리기 검증
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 저장 실패 후 남은 카드를 추천 음식 이름으로 확인
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: Use now로 연 체크인에 추천 음식이 자동 추가됨을 검증
// AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
// Changed: 스택 맨 위 카드의 Use now 흐름과 시도 없이 돌아왔을 때의 카드 복귀 검증

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mountMeal, control, click, waitFor, act, deferred } = require('../../helpers/meal-checkin-screen.cjs');
const { homeSuggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { completionDraft, completionResponse } = require('../../fixtures/meal-completion.cjs');
const { saveMealDraft } = require('../../../src/data/storage/mealStorage.ts');

// 묶음의 첫 장은 주어진 카드이고 나머지 두 장은 결정하지 않는 다른 추천이다.
const batchWith = card => [card, homeSuggestionResponse({ id: '98', what_to_try: 'Second food' }),
  homeSuggestionResponse({ id: '99', what_to_try: 'Third food' })];
// 스택의 한 자리. 그 자리 카드 안의 요소만 찾을 때 쓴다.
const slot = (app, index) => ({ container: app.container.querySelector(`[data-testid="suggestion-stack-card-${index}"]`) });

test('Use now는 맨 위 카드의 저장에 성공한 뒤에만 그 추천으로 새 식사 체크인을 연다', async t => {
  const firstSave = deferred();
  const decisions = [];
  const saved = [];
  const card = homeSuggestionResponse({ id: '72' });
  const app = await mountMeal(t, { initialPath: '/recommendation', suggestions: saved, respond(path, method, init) {
    if (path === '/api/v1/suggestions/batch' && method === 'POST') return Response.json(batchWith(card));
    if (path === '/api/v1/suggestions/72/decision' && method === 'PUT') {
      decisions.push(JSON.parse(init.body));
      if (decisions.length === 1) return firstSave.promise;
      const result = { ...card, ...decisions.at(-1) };
      saved.push(result);
      return Response.json(result);
    }
    if (path === '/api/v1/suggestions/72/decision' && method === 'DELETE') {
      saved.pop();
      return Response.json(card);
    }
  } });
  await waitFor(() => slot(app, 0).container?.textContent.includes(card.what_to_try));
  const button = control(app, 'button', 'Use now');
  await act(async () => { button.click(); button.click(); });
  const save = { status: 'SAVED', dismiss_reasons: [] };
  assert.deepEqual(decisions, [save]);
  assert.equal(app.pathname, '/recommendation');

  await act(async () => firstSave.resolve(Response.json({}, { status: 503 })));
  await waitFor(() => app.container.querySelector('[role="alert"]'));
  assert.ok(app.container.textContent.includes(card.what_to_try));
  await click(control(app, 'button', 'Use now'));
  await waitFor(() => app.pathname === '/meal-checkin' && app.container.textContent.includes('Trying this suggestion'));
  assert.equal(new URL(window.location.href).searchParams.get('tryingSuggestionId'), card.id);
  assert.deepEqual(saved.map(item => [item.id, item.status]), [[card.id, 'SAVED']]);
  await click(control(app, 'button', 'Go back'));
  // 식사를 저장하지 않고 돌아오면 저장을 되돌리고, 완료 면이 아닌 같은 카드로 돌아온다.
  await waitFor(() => app.pathname === '/recommendation'
    && control(app, 'button', 'Use now').getAttribute('aria-disabled') !== 'true');
  assert.ok(slot(app, 0).container.textContent.includes('What to try'));
  assert.ok(!slot(app, 0).container.textContent.includes('Suggestion saved'));
  // 나머지 두 장은 체크인을 다녀와도 결정 전 그대로 남아 있다.
  assert.ok(slot(app, 1).container.textContent.includes('Second food'));
  assert.ok(slot(app, 2).container.textContent.includes('Third food'));
  assert.deepEqual(decisions, [save, save]);
  assert.deepEqual(saved, []);
  // 돌아온 카드에서 Save 를 누르면 평소처럼 그 카드가 저장 완료 면으로 바뀐다.
  await click(control(app, 'button', 'Save suggestion'));
  await waitFor(() => slot(app, 0).container.textContent.includes('Suggestion saved') && control(slot(app, 0), 'button', '↶ Undo'));
  assert.deepEqual(saved.map(item => [item.id, item.status]), [[card.id, 'SAVED']]);
});

test('Use now 후 돌아왔을 때 저장을 되돌리지 못하면 그 카드에 저장 완료와 오류를 보여 주고 직접 되돌릴 수 있다', async t => {
  const card = homeSuggestionResponse({ id: '72' });
  const undos = [];
  let online = false;
  const app = await mountMeal(t, { initialPath: '/recommendation', respond(path, method, init) {
    if (path === '/api/v1/suggestions/batch' && method === 'POST') return Response.json(batchWith(card));
    if (path === '/api/v1/suggestions/72/decision' && method === 'PUT') {
      return Response.json({ ...card, ...JSON.parse(init.body) });
    }
    if (path === '/api/v1/suggestions/72/decision' && method === 'DELETE') {
      undos.push(online);
      return online ? Response.json(card) : Response.json({ error_code: 'UNAVAILABLE' }, { status: 503 });
    }
  } });
  await waitFor(() => slot(app, 0).container?.textContent.includes(card.what_to_try));
  await click(control(app, 'button', 'Use now'));
  await waitFor(() => app.pathname === '/meal-checkin');
  await click(control(app, 'button', 'Go back'));
  await waitFor(() => app.pathname === '/recommendation' && slot(app, 0).container.querySelector('[role="alert"]')
    && control(slot(app, 0), 'button', '↶ Undo'));
  assert.ok(slot(app, 0).container.textContent.includes('Suggestion saved'));
  assert.deepEqual(undos, [false]);
  online = true;
  await click(control(slot(app, 0), 'button', '↶ Undo'));
  await waitFor(() => control(app, 'button', 'Use now').getAttribute('aria-disabled') !== 'true');
  assert.deepEqual(undos, [false, true]);
});

async function saveUseNowCheckin(t, linked) {
  const draft = completionDraft();
  await saveMealDraft({ ...draft, foods: draft.foods.slice(0, 1) });
  const card = homeSuggestionResponse({ id: '31' });
  const saved = [];
  const meals = [];
  const app = await mountMeal(t, { initialPath: '/recommendation', suggestions: saved, meals,
    respond(path, method, init) {
      if (path === '/api/v1/suggestions/batch' && method === 'POST') return Response.json(batchWith(card));
      if (path === '/api/v1/suggestions/31/decision' && method === 'PUT') {
        saved.push({ ...card, ...JSON.parse(init.body) });
        return Response.json(saved[0]);
      }
      if (path === '/api/v1/suggestions/31/decision' && method === 'DELETE') {
        saved.pop();
        return Response.json(card);
      }
      if (path === '/api/v1/meals' && method === 'PUT') {
        // 이어 쓰는 초안의 기존 음식은 그대로 두고 추천 음식을 뒤에 추가해 그 음식에 연결한다.
        assert.deepEqual(JSON.parse(init.body).foods.map(food => [food.name, food.food_recommendation_ids]),
          [['Carrot rice', []], [card.what_to_try, linked ? [card.id] : []]]);
        if (linked) saved[0].status = 'TRIED';
        const base = completionResponse({ linked: true });
        meals.push({ ...base, foods: [{ ...base.foods[0], recommendation_tries: [] },
          { ...base.foods[1], name: card.what_to_try,
            recommendation_tries: linked ? base.foods[0].recommendation_tries : [] }] });
        return Response.json(meals[0]);
      }
    },
  });
  await waitFor(() => slot(app, 0).container?.textContent.includes(card.what_to_try));
  await click(control(app, 'button', 'Use now'));
  await waitFor(() => control(app, 'button', 'Continue draft'));
  await click(control(app, 'button', 'Continue draft'));
  await waitFor(() => control(app, 'button', 'Save check-in') && app.container.textContent.includes(card.what_to_try));
  if (!linked) await click(control(app, 'checkbox', '☑ Trying this suggestion'));
  await click(control(app, 'button', 'Save check-in'));
  await waitFor(() => app.container.textContent.includes('Check-in saved'));
  await click(control(app, 'button', 'Go back'));
  await waitFor(() => app.pathname === '/recommendation');
  return { app, saved };
}

test('Use now로 연결한 식사를 저장하면 그 카드는 저장 완료를 보여 주고 되돌리기를 숨긴다', async t => {
  const { app, saved } = await saveUseNowCheckin(t, true);
  await waitFor(() => slot(app, 0).container.textContent.includes('Suggestion saved')
    && control(slot(app, 0), 'button', 'Regenerate'));
  // 시도한 추천의 저장은 돌아와도 되돌리지 않는다.
  assert.deepEqual(saved.map(item => item.status), ['TRIED']);
  await waitFor(() => ![...slot(app, 0).container.querySelectorAll('[role="button"]')].some(node => node.textContent === '↶ Undo'));
  await click(control(app, 'button', 'Back to Home'));
  await waitFor(() => app.pathname === '/home');
});

test('Use now에서 추천 연결을 해제하고 식사를 저장한 뒤 돌아오면 저장을 되돌리고 같은 카드로 돌아온다', async t => {
  const { app, saved } = await saveUseNowCheckin(t, false);
  await waitFor(() => control(app, 'button', 'Use now').getAttribute('aria-disabled') !== 'true');
  assert.ok(slot(app, 0).container.textContent.includes('What to try'));
  assert.ok(!slot(app, 0).container.textContent.includes('Suggestion saved'));
  assert.deepEqual(saved, []);
});
