// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 카드 스택의 배치 계산 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { frontCardAt, stackCardPlacement, stackStops, wrapDistance } = require('../../../src/features/suggestions/stackLayout.ts');

test('스택 위치는 세 장을 주기로 같은 카드를 맨 위에 둔다', () => {
  assert.deepEqual([-1, 0, 1, 2, 3, 4].map(position => frontCardAt(position, 3)), [2, 0, 1, 2, 0, 1]);
  // 절반을 넘기 전까지는 원래 카드가 맨 위다.
  assert.deepEqual([0.4, 0.6, 2.4, 2.6].map(position => frontCardAt(position, 3)), [0, 1, 2, 0]);
});

test('맨 위 카드로부터의 거리는 왼쪽 -1, 오른쪽 +1 로 접힌다', () => {
  assert.deepEqual([0, 1, 2, -1, -2, 3].map(distance => wrapDistance(distance, 3)), [0, 1, -1, -1, 1, 0]);
});

test('맨 위 카드는 가운데에 제 크기로, 양옆 카드는 스택 가장자리에 맞춰 작고 어둡게 놓인다', () => {
  const width = 390;
  const front = stackCardPlacement(0, 3, width);
  const right = stackCardPlacement(1, 3, width);
  const left = stackCardPlacement(-1, 3, width);
  // 맨 위 카드는 화면 좌우 여백(24)만 뺀, 카드 한 장일 때와 같은 폭이다.
  assert.deepEqual(front, { cardWidth: 342, x: 0, scale: 1, dim: 0 });
  assert.equal(right.x, -left.x);
  assert.ok(right.x > 0);
  assert.equal(right.scale, 0.9);
  assert.equal(left.scale, 0.9);
  assert.ok(right.dim > 0.5);
  // 옆 카드의 바깥 가장자리가 스택 가장자리와 만나고, 맨 위 카드 옆으로 일부가 보인다.
  const rightEdge = width / 2 + right.x + (right.cardWidth * right.scale) / 2;
  assert.ok(Math.abs(rightEdge - width) < 1e-9);
  assert.equal(rightEdge - (width / 2 + front.cardWidth / 2), 24);
});

test('옆자리를 지난 카드는 맨 위 카드 뒤로 숨어 반대쪽으로 이어진다', () => {
  const width = 390;
  const beforeWrap = stackCardPlacement(1.49, 3, width);
  const afterWrap = stackCardPlacement(1.51, 3, width);
  // 넘어가는 순간 두 쪽 모두 가운데 뒤에 있어 위치가 튀지 않는다.
  assert.ok(Math.abs(beforeWrap.x) < 2 && Math.abs(afterWrap.x) < 2);
  assert.ok(beforeWrap.x >= 0 && afterWrap.x <= 0);
  assert.ok(Math.abs(beforeWrap.scale - afterWrap.scale) < 0.01);
  assert.ok(beforeWrap.dim > stackCardPlacement(1, 3, width).dim);
});

test('배치가 꺾이는 위치는 한 번의 드래그 범위와 모든 카드 자리를 덮는다', () => {
  const stops = stackStops(3);
  assert.equal(stops[0], -1);
  assert.equal(stops.at(-1), 3);
  assert.ok(stops.every((stop, index) => index === 0 || stop - stops[index - 1] === 0.5));
});
