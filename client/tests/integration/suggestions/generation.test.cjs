// AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
// Changed: Food targets, automatic generation, reselection and retry boundaries
// AI-generated with Claude Sonnet 5.5, 2026-11-03, reviewed by Jaemin Kim
// Changed: 서버 식사 상세·음식 단위 추천 응답 모양으로 수정
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: Eaten 추천 제외 및 음식 단위 요청 검증

// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: 음식 단위 추천 요청 기대값 반영
// AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung
// Changed: 선택적 추가 추천·중복 클릭·응답 복구·대상 재선택 검증

// AI-generated with GPT-6, 2026-11-22, reviewed by Haechan Jung
// Changed: 추천 생성 대상·중복 방지·실패 복구 검증 분리
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 홈 추천 생성·재시도·결정 중복 방지와 재생성 기기 환경 검증
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 추천 음식 이름 필드와 LLM 생성 대기 시간 기준으로 변경
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 세 장 묶음 생성과 자리별 결정·재생성 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { homeSuggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { React, act, renderHook, waitFor, deferred } = require('../../helpers/react-harness.cjs');
require('../../helpers/native-boundaries.cjs').nativeBoundaries(name => {
  if (name === 'expo') return { uuid: { v4: require('node:crypto').randomUUID } };
  if (name === 'react-native') return { AppState: { addEventListener: () => ({ remove() {} }) } };
});
const { useRecommendationFlow } = require('../../../src/features/suggestions/hooks/useRecommendationFlow.ts');

const BATCH = '/api/v1/suggestions/batch';
const cards = (overrides = {}) => ['31', '32', '33'].map((id, index) =>
  homeSuggestionResponse({ id, what_to_try: `Food ${index + 1}`, ...overrides }));
const ids = hook => hook.current.slots.map(slot => slot.card?.id ?? null);
// 마지막 응답 뒤에 남은 상태 알림을 테스트가 끝나기 전에 모두 반영한다.
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
const statuses = hook => hook.current.slots.map(slot => slot.card?.status ?? null);

function generate(t, response) {
  return t.mock.method(global, 'fetch', async (url, init) => {
    assert.equal(new URL(url).pathname, BATCH);
    assert.equal(init.method, 'POST');
    assert.equal(init.body, undefined);
    return response(init);
  });
}

test('화면에 진입하면 추천 세 장을 한 번에 요청하고 다시 그려도 중복 생성하지 않는다', async t => {
  const pending = deferred();
  const post = generate(t, () => pending.promise);
  const hook = await renderHook(t, () => useRecommendationFlow('1'), {
    wrapper: child => React.createElement(React.StrictMode, null, child),
  });
  await act(async () => { hook.current.request(); hook.current.request(); });
  assert.deepEqual(ids(hook), [null, null, null]);
  assert.equal(hook.current.ready, false);
  assert.equal(post.mock.callCount(), 1);
  await act(async () => pending.resolve(Response.json(cards())));
  await waitFor(() => hook.current.ready);
  await hook.rerender();
  assert.deepEqual(hook.current.slots.map(slot => slot.card.whatToTry), ['Food 1', 'Food 2', 'Food 3']);
  assert.deepEqual(statuses(hook), ['pending', 'pending', 'pending']);
  assert.equal(post.mock.callCount(), 1);
});

for (const failure of ['서버 오류', '시간 초과', '불완전한 카드', '두 장뿐인 묶음']) {
  test(`${failure} 후에는 명시적으로 재시도해야 새 카드 세 장이 표시된다`, async t => {
    const timeout = new AbortController();
    t.mock.method(AbortSignal, 'timeout', milliseconds => {
      assert.equal(milliseconds, 70_000);
      return timeout.signal;
    });
    let retry = false;
    const post = generate(t, ({ signal }) => {
      if (retry) return Response.json(cards());
      if (failure === '시간 초과') {
        return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
      }
      if (failure === '서버 오류') return Response.json({ error_code: 'GENERATION_FAILED' }, { status: 503 });
      if (failure === '두 장뿐인 묶음') return Response.json(cards().slice(0, 2));
      return Response.json(cards().map((card, index) => index === 1 ? { ...card, what_to_try: '' } : card));
    });
    const hook = await renderHook(t, () => useRecommendationFlow('1'));
    if (failure === '시간 초과') await act(async () => timeout.abort());
    await waitFor(() => hook.current.generationFailed);
    await hook.rerender();
    assert.deepEqual(ids(hook), [null, null, null]);
    assert.equal(post.mock.callCount(), 1);
    retry = true;
    await act(async () => { hook.current.request(); hook.current.request(); });
    await waitFor(() => hook.current.ready);
    assert.deepEqual(ids(hook), ['31', '32', '33']);
    assert.equal(hook.current.generationFailed, false);
    assert.equal(post.mock.callCount(), 2);
  });
}

test('응답 전에 아이가 바뀌면 새 아이의 카드만 표시한다', async t => {
  const first = deferred();
  const second = deferred();
  let childId = '1';
  const post = generate(t, () => childId === '1' ? first.promise : second.promise);
  const hook = await renderHook(t, () => useRecommendationFlow(childId), {
    wrapper: child => React.cloneElement(child, { key: childId }),
  });
  childId = '2';
  await hook.rerender();
  const theirs = ['41', '42', '43'].map(id => homeSuggestionResponse({ id, user_id: '2' }));
  await act(async () => second.resolve(Response.json(theirs)));
  await waitFor(() => hook.current.ready);
  await act(async () => first.resolve(Response.json(cards())));
  assert.deepEqual(ids(hook), ['41', '42', '43']);
  assert.equal(post.mock.callCount(), 2);
});

test('결정에 실패하면 카드를 유지하고 제외·되돌리기 중에 같은 자리의 중복 요청을 막는다', async t => {
  const writes = [];
  const dismissal = deferred();
  const undo = deferred();
  let retry = false;
  t.mock.method(global, 'fetch', async (url, init) => {
    const path = new URL(url).pathname;
    if (path === BATCH && init.method === 'POST') return Response.json(cards());
    assert.equal(path, '/api/v1/suggestions/32/decision');
    writes.push(init.method);
    if (init.method === 'PUT') {
      assert.deepEqual(JSON.parse(init.body), { status: 'DISMISSED', dismiss_reasons: ['DISLIKE'] });
      return retry ? dismissal.promise : Response.json({ error_code: 'UNAVAILABLE' }, { status: 503 });
    }
    assert.equal(init.method, 'DELETE');
    return undo.promise;
  });
  const hook = await renderHook(t, () => useRecommendationFlow('1'));
  await waitFor(() => hook.current.ready);
  const dismiss = () => hook.current.changeDecision(1, 'dismissed', ['dislike']);
  await act(async () => dismiss());
  await waitFor(() => hook.current.slots[1].decisionFailed);
  assert.deepEqual(statuses(hook), ['pending', 'pending', 'pending']);
  assert.deepEqual(hook.current.slots.map(slot => slot.decisionFailed), [false, true, false]);
  retry = true;
  await act(async () => { dismiss(); dismiss(); });
  assert.deepEqual(writes, ['PUT', 'PUT']);
  assert.deepEqual(hook.current.slots.map(slot => slot.deciding), [false, true, false]);
  assert.equal(hook.current.slots[1].decisionFailed, false);
  await act(async () => dismissal.resolve(Response.json(homeSuggestionResponse({
    id: '32', status: 'DISMISSED', dismiss_reasons: ['DISLIKE'],
  }))));
  await waitFor(() => hook.current.slots[1].card.status === 'dismissed' && !hook.current.deciding);
  assert.deepEqual(hook.current.slots[1].card.dismissReasons, ['dislike']);
  assert.deepEqual(statuses(hook), ['pending', 'dismissed', 'pending']);
  await act(async () => { hook.current.changeDecision(1, 'pending'); hook.current.changeDecision(1, 'pending'); });
  await act(async () => undo.resolve(Response.json(homeSuggestionResponse({ id: '32' }))));
  await waitFor(() => hook.current.slots[1].card.status === 'pending' && !hook.current.deciding);
  assert.deepEqual(writes, ['PUT', 'PUT', 'DELETE']);
  await settle();
});

test('한 자리의 결정이 진행 중이어도 다른 자리는 따로 결정할 수 있다', async t => {
  const first = deferred();
  const decisions = [];
  t.mock.method(global, 'fetch', async (url, init) => {
    const path = new URL(url).pathname;
    if (path === BATCH) return Response.json(cards());
    const id = path.split('/')[4];
    decisions.push([id, JSON.parse(init.body).status]);
    const saved = homeSuggestionResponse({ id, status: 'SAVED', saved_at: '2026-10-21T00:00:00Z' });
    return id === '31' ? first.promise : Response.json(saved);
  });
  const hook = await renderHook(t, () => useRecommendationFlow('1'));
  await waitFor(() => hook.current.ready);
  await act(async () => hook.current.changeDecision(0, 'saved'));
  await act(async () => hook.current.changeDecision(2, 'saved'));
  await waitFor(() => hook.current.slots[2].card.status === 'saved');
  assert.deepEqual(statuses(hook), ['pending', 'pending', 'saved']);
  assert.deepEqual(hook.current.slots.map(slot => slot.deciding), [true, false, false]);
  await act(async () => first.resolve(Response.json(
    homeSuggestionResponse({ id: '31', status: 'SAVED', saved_at: '2026-10-21T00:00:00Z' }))));
  await waitFor(() => !hook.current.deciding);
  assert.deepEqual(statuses(hook), ['saved', 'pending', 'saved']);
  assert.deepEqual(decisions, [['31', 'SAVED'], ['33', 'SAVED']]);
  await settle();
});

test('결정한 카드만 재생성할 수 있고, 재생성은 그 자리의 카드 한 장만 바꾸며 실패하면 다시 시도할 수 있다', async t => {
  const replacement = deferred();
  let single = 0;
  t.mock.method(global, 'fetch', async (url, init) => {
    const path = new URL(url).pathname;
    if (path === BATCH) return Response.json(cards());
    if (path === '/api/v1/suggestions' && init.method === 'POST') {
      single += 1;
      return single === 1 ? Response.json({ error_code: 'GENERATION_FAILED' }, { status: 502 }) : replacement.promise;
    }
    assert.equal(path, '/api/v1/suggestions/32/decision');
    return Response.json(homeSuggestionResponse({ id: '32', status: 'DISMISSED', dismiss_reasons: [] }));
  });
  const hook = await renderHook(t, () => useRecommendationFlow('1'));
  await waitFor(() => hook.current.ready);
  // 결정 전 카드는 재생성하지 않는다.
  await act(async () => hook.current.regenerate(1));
  assert.equal(single, 0);
  await act(async () => hook.current.changeDecision(1, 'dismissed', []));
  await waitFor(() => hook.current.slots[1].card.status === 'dismissed');
  await act(async () => hook.current.regenerate(1));
  await waitFor(() => hook.current.slots[1].regenerationFailed);
  assert.deepEqual(ids(hook), ['31', '32', '33']);
  await act(async () => { hook.current.regenerate(1); hook.current.regenerate(1); });
  assert.equal(single, 2);
  assert.deepEqual(hook.current.slots.map(slot => slot.regenerating), [false, true, false]);
  assert.equal(hook.current.slots[1].regenerationFailed, false);
  // 재생성 중에도 다른 자리는 결정 전 상태로 남아 있고 묶음을 다시 받지 않는다.
  assert.deepEqual(statuses(hook), ['pending', 'dismissed', 'pending']);
  await act(async () => replacement.resolve(Response.json(homeSuggestionResponse({ id: '34', what_to_try: 'Food 4' }))));
  await waitFor(() => hook.current.slots[1].card.id === '34');
  assert.deepEqual(ids(hook), ['31', '34', '33']);
  assert.deepEqual(statuses(hook), ['pending', 'pending', 'pending']);
  assert.equal(hook.current.slots[1].regenerating, false);
  await settle();
});
