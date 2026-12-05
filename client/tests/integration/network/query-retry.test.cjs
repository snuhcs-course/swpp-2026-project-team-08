// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 앱 공통 QueryClient의 연결·서버 오류 수동 재시도와 기타 오류 자동 재시도 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
require('../../helpers/native-boundaries.cjs').nativeBoundaries();
const { createAppQueryClient } = require('../../../src/data/queries/createAppQueryClient.ts');
const { apiRequest } = require('../../../src/data/network/apiClient.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');

function clientFor(t) {
  const client = createAppQueryClient({ queries: { retryDelay: 0, gcTime: Infinity, staleTime: 0 } });
  t.after(() => client.clear());
  return client;
}

for (const failure of ['connection', '503', '401', 'invalid-response']) {
  test(`${failure}: 실패 안내 후 자동 재시도하지 않고 명시적 재시도만 요청한다`, async t => {
    const notices = [];
    t.after(subscribeRequestFailures(kind => notices.push(kind)));
    let attempts = 0;
    let failing = true;
    t.mock.method(global, 'fetch', async () => {
      attempts++;
      if (!failing) return Response.json({ saved: true });
      if (failure === 'connection') throw new TypeError('offline');
      if (failure === 'invalid-response') return new Response('not-json');
      return Response.json({}, { status: Number(failure) });
    });
    const client = clientFor(t);
    const query = { queryKey: ['policy'], queryFn: ({ signal }) => apiRequest('/test', { signal }) };
    const expected = failure === 'connection' ? 'connection' : 'request';
    await assert.rejects(client.fetchQuery(query));
    assert.equal(attempts, 1);
    assert.deepEqual(notices, [expected]);
    await assert.rejects(client.fetchQuery(query));
    assert.equal(attempts, 2);
    assert.deepEqual(notices, [expected, expected]);
    failing = false;
    assert.deepEqual(await client.fetchQuery(query), { saved: true });
    assert.equal(attempts, 3);
    assert.deepEqual(notices, [expected, expected]);
  });
}

for (const recovers of [true, false]) {
  test(`안내 대상이 아닌 조회 오류는 한 번만 자동 재시도한다 (${recovers ? '복구' : '계속 실패'})`, async t => {
    const notices = [];
    t.after(subscribeRequestFailures(kind => notices.push(kind)));
    let attempts = 0;
    const result = clientFor(t).fetchQuery({ queryKey: ['local'], queryFn: async () => {
      attempts++;
      if (!recovers || attempts === 1) throw new Error('Local read failed');
      return 'restored';
    } });
    if (recovers) assert.equal(await result, 'restored');
    else await assert.rejects(result, /Local read failed/);
    assert.equal(attempts, 2);
    assert.deepEqual(notices, []);
  });
}
