// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Telemetry 매개변수 계산 규칙 검사
// AI-generated with Claude Fable 5.2, 2026-12-01, reviewed by Luna Kim
// Changed: 요청 실패 원인 분류 검사
// AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
// Changed: 연결 실패·쓸 수 없는 성공 응답 분류 검사
// AI-generated with Claude Fable 5.2, 2026-12-08, reviewed by Luna Kim
// Changed: 요청 경로 이름 규칙 검사

const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');

const {
  elapsedSeconds, foodDetailFlags, hasIngredientResults, hoursSince, reviewTelemetrySummary,
  apiEndpointName, requestFailureDetails, telemetryScreenName,
} = require('../../../src/rules/telemetry.ts');

const food = (patch = {}) => ({
  id: 'f1', name: 'Soup', ingredients: [], preparation: '', servingNote: '',
  source: 'parent', confirmed: true, ...patch,
});

const flagCases = [
  { title: '선택 항목을 비운 음식은 모든 표시가 0이다', input: food(),
    expected: { has_ingredients: 0, has_cooking_method: 0, has_serving_detail: 0, has_acceptance: 0,
      ingredient_count: 0 } },
  { title: '공백만 있는 제공 메모는 입력으로 세지 않는다', input: food({ servingNote: '  ' }),
    expected: { has_ingredients: 0, has_cooking_method: 0, has_serving_detail: 0, has_acceptance: 0,
      ingredient_count: 0 } },
  { title: '수용 정도 0은 입력한 값이다', input: food({ acceptance: 0 }),
    expected: { has_ingredients: 0, has_cooking_method: 0, has_serving_detail: 0, has_acceptance: 1,
      ingredient_count: 0 } },
  { title: '모든 선택 항목을 채우면 모든 표시가 1이다',
    input: food({ ingredients: ['carrot'], preparation: 'boiled', servingNote: 'cut small', acceptance: 3 }),
    expected: { has_ingredients: 1, has_cooking_method: 1, has_serving_detail: 1, has_acceptance: 1,
      ingredient_count: 1 } },
];
for (const { title, input, expected } of flagCases) {
  test(title, () => assert.deepEqual(foodDetailFlags(input), expected));
}

test('음식 표시에는 음식 이름이나 입력 내용이 들어가지 않는다', () => {
  const flags = foodDetailFlags(food({ name: 'Secret stew', servingNote: 'private note' }));
  assert.ok(Object.values(flags).every((value) => typeof value === 'number'));
});

const elapsedCases = [
  { title: '시작을 보지 못하면 시간을 보고하지 않는다', startedAt: null, now: 5000, expected: undefined },
  { title: '시계가 뒤로 가면 시간을 보고하지 않는다', startedAt: 5000, now: 4000, expected: undefined },
  { title: '같은 시각은 0초다', startedAt: 5000, now: 5000, expected: 0 },
  { title: '밀리초는 초로 반올림한다', startedAt: 1000, now: 3600, expected: 3 },
];
for (const { title, startedAt, now, expected } of elapsedCases) {
  test(title, () => assert.equal(elapsedSeconds(startedAt, now), expected));
}

const outcome = (foodId, confirmed, ingredientIds = []) => ({
  foodId, decision: { confirmed, suggested: null },
  ingredients: ingredientIds.map((id) => ({ id, name: id, decision: { confirmed: null, suggested: null } })),
});
const tag = (category) => ({ id: `${category}-tag`, category, value: 'v' });

test('결과별 음식 수와 사유가 있는 안 먹은 음식 수를 센다', () => {
  const summary = reviewTelemetrySummary(
    [outcome('a', 'eaten'), outcome('b', 'tasted'), outcome('c', 'untouched', ['c-1']),
      outcome('d', 'unclear'), outcome('e', null)],
    { a: [tag('texture')], b: [tag('notSure')], 'c-1': [tag('smell'), tag('color')] },
  );
  assert.deepEqual(summary, {
    eaten_count: 1, tasted_count: 1, untouched_count: 1, unclear_count: 1,
    not_eaten_count: 3, not_eaten_with_reason: 1, reason_count: 4,
  });
});

test('사유가 없으면 사유 관련 수가 모두 0이다', () => {
  const summary = reviewTelemetrySummary([outcome('a', 'untouched')], {});
  assert.equal(summary.not_eaten_count, 1);
  assert.equal(summary.not_eaten_with_reason, 0);
  assert.equal(summary.reason_count, 0);
});

const screenCases = [
  { title: '빈 경로는 index다', segments: [], params: {}, expected: 'index' },
  { title: '라우트 그룹은 이름에서 뺀다', segments: ['(main)', 'home'], params: {}, expected: 'home' },
  { title: '기록 ID는 자리표시자로 남긴다', segments: ['meal', '[mealId]'], params: { mealId: '9f2c' }, expected: 'meal/[mealId]' },
  { title: '고정된 단계 이름은 채운다', segments: ['onboarding', '[step]'], params: { step: 'consent' }, expected: 'onboarding/consent' },
  { title: '형식에 맞지 않는 값은 채우지 않는다', segments: ['(main)', 'section', '[name]'], params: { name: 'a b@c.com' },
    expected: 'section/[name]' },
];
for (const { title, segments, params, expected } of screenCases) {
  test(title, () => assert.equal(telemetryScreenName(segments, params), expected));
}

const hourCases = [
  { title: '저장 시각이 없으면 경과 시간을 보고하지 않는다', iso: undefined, expected: undefined },
  { title: '읽을 수 없는 시각은 경과 시간을 보고하지 않는다', iso: 'not a date',
    expected: undefined },
  { title: '미래 시각은 경과 시간을 보고하지 않는다', iso: '2026-11-30T13:00:00Z',
    expected: undefined },
  { title: '같은 시각은 0시간이다', iso: '2026-11-30T12:00:00Z', expected: 0 },
  { title: '경과 시간은 소수 첫째 자리까지다', iso: '2026-11-30T09:45:00Z', expected: 2.3 },
];
const noon = Date.parse('2026-11-30T12:00:00Z');
for (const { title, iso, expected } of hourCases) {
  test(title, () => assert.equal(hoursSince(iso, noon), expected));
}

const ingredientOutcome = (patch) => ({
  foodId: 'a', decision: { confirmed: 'tasted', suggested: null },
  ingredients: [
    { id: 'a-1', name: 'carrot', decision: { confirmed: null, suggested: null }, ...patch },
  ],
});
const ingredientCases = [
  { title: '재료가 없는 음식만 있으면 재료 단위 결과가 없다',
    input: [outcome('a', 'eaten')], expected: 0 },
  { title: '고르지 않은 재료는 재료 단위 결과가 아니다',
    input: [ingredientOutcome({ selected: false })], expected: 0 },
  { title: '고른 재료가 있으면 재료 단위 결과가 있다',
    input: [ingredientOutcome({ selected: true })], expected: 1 },
  { title: '결과를 정한 재료가 있으면 재료 단위 결과가 있다',
    input: [ingredientOutcome({ decision: { confirmed: 'untouched', suggested: null } })],
    expected: 1 },
];
for (const { title, input, expected } of ingredientCases) {
  test(title, () => assert.equal(hasIngredientResults(input), expected));
}

const named = (name, message) => Object.assign(new Error(message), { name });
// apiClient의 ApiError·ConnectionError와 같은 이름·필드를 가진 오류.
const apiError = (status, errorCode) =>
  Object.assign(named('ApiError', errorCode), { status, errorCode });
const connectionError = (cause) =>
  Object.assign(new Error('Network request failed', { cause }), { name: 'ConnectionError' });
const failureCases = [
  { title: '서버 오류 응답은 상태와 고정 코드를 남긴다', input: apiError(502, 'GENERATION_FAILED'),
    expected: { reason: 'server', status: 502, error_code: 'GENERATION_FAILED' } },
  { title: '고정 코드 형식이 아닌 서버 코드는 OTHER로 바꾼다', input: apiError(500, 'user kim failed'),
    expected: { reason: 'server', status: 500, error_code: 'OTHER' } },
  { title: '본문을 읽을 수 없는 오류 응답도 server다', input: apiError(400, 'UNKNOWN'),
    expected: { reason: 'server', status: 400, error_code: 'UNKNOWN' } },
  { title: '본문을 읽을 수 없는 성공 응답은 bad_response다', input: apiError(200, 'INVALID_RESPONSE'),
    expected: { reason: 'bad_response' } },
  { title: '본문을 읽을 수 없는 생성 응답도 bad_response다', input: apiError(201, 'INVALID_RESPONSE'),
    expected: { reason: 'bad_response' } },
  { title: '대기 시간 초과는 timeout이다', input: named('TimeoutError', 'timed out'),
    expected: { reason: 'timeout' } },
  { title: '중단된 요청은 timeout이다', input: named('AbortError', 'Aborted'),
    expected: { reason: 'timeout' } },
  { title: 'API 클라이언트의 연결 실패는 network다',
    input: connectionError(new TypeError('Network request failed')),
    expected: { reason: 'network' } },
  { title: '원인 메시지와 관계없이 API 클라이언트의 연결 실패는 network다',
    input: connectionError(new TypeError('Load failed')), expected: { reason: 'network' } },
  { title: '서버에 닿지 못한 fetch 오류는 network다', input: new TypeError('Network request failed'),
    expected: { reason: 'network' } },
  { title: '네트워크와 무관한 TypeError는 bad_response다', input: new TypeError('x is undefined'),
    expected: { reason: 'bad_response' } },
  { title: '쓸 수 없는 응답은 bad_response다', input: new Error('Incomplete generated suggestion'),
    expected: { reason: 'bad_response' } },
  { title: '오류 객체가 아니면 unknown이다', input: 'failed', expected: { reason: 'unknown' } },
  { title: '값이 없으면 unknown이다', input: undefined, expected: { reason: 'unknown' } },
];
for (const { title, input, expected } of failureCases) {
  test(title, () => assert.deepEqual(requestFailureDetails(input), expected));
}

test('실패 원인에는 오류 메시지 글이 들어가지 않는다', () => {
  const details = requestFailureDetails(new Error('private text from a response'));
  assert.equal(JSON.stringify(details).includes('private'), false);
});

const endpointCases = [
  { title: '고정 경로는 그대로 둔다', path: '/api/v1/meals', expected: '/api/v1/meals' },
  { title: '숫자 ID는 :id로 바꾼다', path: '/api/v1/meals/128', expected: '/api/v1/meals/:id' },
  { title: 'UUID는 :id로 바꾼다',
    path: '/api/v1/suggestions/3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f/decision',
    expected: '/api/v1/suggestions/:id/decision' },
  { title: '하이픈이 있는 고정 이름은 그대로 둔다', path: '/api/v1/auth/email-change/confirm',
    expected: '/api/v1/auth/email-change/confirm' },
  { title: '쿼리 문자열은 뺀다', path: '/api/v1/meals?search=carrot&date=2026-12-01',
    expected: '/api/v1/meals' },
  { title: '인코딩된 값은 :id로 바꾼다', path: '/api/v1/meals/a%20b', expected: '/api/v1/meals/:id' },
];
for (const { title, path, expected } of endpointCases) {
  test(title, () => assert.equal(apiEndpointName(path), expected));
}

test('요청 경로 이름은 100자를 넘지 않는다', () => {
  assert.equal(apiEndpointName(`/api/${'segment/'.repeat(40)}`).length, 100);
});
