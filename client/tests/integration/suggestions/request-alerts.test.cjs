// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 진입 자동 안내 제외와 사용자 요청 Alert·결정 실패 문구 구분 검증
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook, waitFor } = require('../../helpers/react-harness.cjs');
const { values } = require('../../helpers/native-boundaries.cjs').nativeBoundaries();
const { homeSuggestionResponse } = require('../../fixtures/server-suggestion.cjs');
const { useRecommendationFlow } = require('../../../src/features/suggestions/hooks/useRecommendationFlow.ts');
const { generateSuggestion } = require('../../../src/data/api/suggestionApi.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
beforeEach(() => values.clear());

for (const failure of ['connection', 'request']) {
  test(`${failure}: 추천 진입만 안내를 생략하고 사용자 요청과 다른 생성 호출의 안내는 유지한다`, async t => {
    const notices = [];
    t.after(subscribeRequestFailures(kind => notices.push(kind)));
    let failing = true;
    const requests = [];
    t.mock.method(global, 'fetch', async (url, init) => {
      const path = new URL(url).pathname;
      requests.push([path, init.method]);
      assert.ok(path === '/api/v1/suggestions' || path === '/api/v1/suggestions/31/decision');
      if (failing) {
        if (failure === 'connection') throw new TypeError('offline');
        return Response.json({}, { status: 503 });
      }
      return Response.json(homeSuggestionResponse(init.method === 'PUT' ? JSON.parse(init.body) : {}));
    });
    const app = await renderHook(t, () => useRecommendationFlow('1'));
    await waitFor(() => app.current.generationFailed);
    assert.deepEqual(notices, []);
    await app.rerender();
    assert.equal(requests.length, 1);

    await act(async () => app.current.request());
    await waitFor(() => notices.length === 1 && app.current.generationFailed);
    assert.deepEqual(notices, [failure]);
    assert.equal(app.current.current, null);

    failing = false;
    await act(async () => app.current.request());
    await waitFor(() => app.current.current?.status === 'pending');
    failing = true;
    for (const status of ['saved', 'dismissed']) {
      const count = notices.length;
      await act(async () => app.current.changeDecision(status, status === 'dismissed' ? ['dislike'] : []));
      await waitFor(() => notices.length === count + 1 && !app.current.busy
        && app.current.decisionFailed === (failure === 'request'));
      assert.equal(app.current.current.status, 'pending');
      assert.equal(app.current.decisionFailed, failure === 'request');
    }

    failing = false;
    await act(async () => app.current.changeDecision('saved'));
    await waitFor(() => app.current.current.status === 'saved' && !app.current.busy);
    failing = true;
    await act(async () => app.current.changeDecision('pending'));
    await waitFor(() => notices.length === 4 && !app.current.busy
      && app.current.decisionFailed === (failure === 'request'));
    assert.equal(app.current.current.status, 'saved');
    assert.equal(app.current.decisionFailed, failure === 'request');
    await act(async () => app.current.regenerate());
    await waitFor(() => app.current.regenerationFailed);
    assert.deepEqual(notices, Array(5).fill(failure));
    assert.equal(app.current.current.status, 'saved');

    // 자동 생성의 안내 제외 옵션이 다음 API 호출에 남지 않는다.
    await assert.rejects(generateSuggestion('1'));
    assert.deepEqual(notices, Array(6).fill(failure));
  });
}
