// AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
// Changed: 추천 생성 실패 원인 Telemetry 기록 검증

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { renderHook, waitFor } = require('../../helpers/react-harness.cjs');
require('../../helpers/native-boundaries.cjs').nativeBoundaries(name => {
  if (name === 'expo') return { uuid: { v4: require('node:crypto').randomUUID } };
  if (name === 'react-native') return { AppState: { addEventListener: () => ({ remove() {} }) } };
});
const telemetry = require('../../../src/data/device/telemetry.ts');
const { useRecommendationFlow } = require('../../../src/features/suggestions/hooks/useRecommendationFlow.ts');

const BATCH = '/api/v1/suggestions/batch';
let failures = [];

beforeEach(() => {
  telemetry.resetTelemetry();
  failures = [];
  telemetry.installTelemetrySink({
    setEnabled: () => undefined,
    setUser: () => undefined,
    log: (name, params) => { if (name === 'suggestion_fail') failures.push(params); },
  });
  telemetry.setTelemetryAccess('user-1');
});

// 화면 진입 시 자동으로 보내는 추천 묶음 요청이 실패한 뒤 기록된 실패 매개변수.
async function recordedFailure(t, respond) {
  t.mock.method(global, 'fetch', async (url, init) => {
    assert.equal(new URL(url).pathname, BATCH);
    return respond(init);
  });
  const hook = await renderHook(t, () => useRecommendationFlow('1'));
  await waitFor(() => hook.current.generationFailed);
  await telemetry.flushTelemetry();
  assert.equal(failures.length, 1);
  const { wait_ms: waitMs, ...details } = failures[0];
  assert.equal(typeof waitMs, 'number');
  return details;
}

const failureCases = [
  { title: '서버에 닿지 못한 요청은 network다',
    respond: () => { throw new TypeError('Network request failed'); },
    expected: { reason: 'network' } },
  { title: '응답 본문을 받는 중 연결이 끊기면 network다',
    respond: () => ({
      status: 200, ok: true, text: async () => { throw new TypeError('connection closed'); },
    }),
    expected: { reason: 'network' } },
  { title: '서버 오류 응답은 상태와 고정 코드를 남긴다',
    respond: () => Response.json({ error_code: 'GENERATION_FAILED' }, { status: 503 }),
    expected: { reason: 'server', status: 503, error_code: 'GENERATION_FAILED' } },
  { title: '본문을 읽을 수 없는 오류 응답은 server다',
    respond: () => new Response('<html>Bad gateway</html>', { status: 502 }),
    expected: { reason: 'server', status: 502, error_code: 'UNKNOWN' } },
  { title: '본문을 읽을 수 없는 성공 응답은 bad_response다',
    respond: () => new Response('not json', { status: 200 }),
    expected: { reason: 'bad_response' } },
  { title: '형식이 맞지 않는 성공 응답은 bad_response다',
    respond: () => Response.json([]),
    expected: { reason: 'bad_response' } },
];
for (const { title, respond, expected } of failureCases) {
  test(`추천 생성 실패: ${title}`, async t => {
    assert.deepEqual(await recordedFailure(t, respond), { error_type: 'generation', ...expected });
  });
}

test('추천 생성 실패: 생성 대기 시간이 끝나면 timeout이다', async t => {
  const timer = new AbortController();
  t.mock.method(AbortSignal, 'timeout', () => timer.signal);
  // 요청이 응답을 기다리는 동안 생성 대기 시간 타이머가 끝난다.
  const details = await recordedFailure(t, ({ signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
    timer.abort(new DOMException('The operation timed out.', 'TimeoutError'));
  }));
  assert.deepEqual(details, { error_type: 'generation', reason: 'timeout' });
});

test('추천 생성 실패 기록에는 오류 메시지 글이 들어가지 않는다', async t => {
  const details = await recordedFailure(t, () => {
    throw new TypeError('private host 10.0.0.7 unreachable');
  });
  assert.equal(JSON.stringify(details).includes('private'), false);
});
