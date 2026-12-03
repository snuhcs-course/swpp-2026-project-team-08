// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 카드 스택의 가로 넘기기 제스처와 자리 버튼 검증
// Runs the real stack and React hooks; native views and animation completion are controlled.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook } = require('../../helpers/react-harness.cjs');
const { mockModules } = require('../../helpers/mock-modules.cjs');

const animations = [];
class Value {
  constructor(value) { this.value = value; this.listeners = new Map(); this.nextId = 0; }
  setValue(value) { this.value = value; for (const listener of this.listeners.values()) listener({ value }); }
  addListener(listener) { this.listeners.set(String(++this.nextId), listener); return String(this.nextId); }
  removeListener(id) { this.listeners.delete(id); }
  stopAnimation() { animations.filter(item => item.value === this && !item.done).forEach(item => item.complete(false)); }
  interpolate(config) { return { value: this, config }; }
}
function timing(value, config) {
  const animation = {
    value, config, done: false,
    start(callback) { this.callback = callback; animations.push(this); },
    complete(finished = true) {
      if (this.done) return;
      this.done = true;
      if (finished) value.setValue(config.toValue);
      this.callback?.({ finished });
    },
  };
  return animation;
}
for (const extension of ['.svg', '.png']) {
  require.extensions[extension] = (module, filename) => { module.exports = filename; };
}
mockModules(name => {
  if (name === 'react-native') return {
    Animated: { Value, timing, View: 'animated-view' },
    PanResponder: { create: handlers => ({ panHandlers: handlers }) },
    View: 'view', Pressable: 'pressable', StyleSheet: { create: styles => styles },
    useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
  if (name === '@expo/vector-icons') return { Feather: () => null };
  if (name.startsWith('@expo/vector-icons/')) return () => null;
  if (name === 'expo-image') return { Image: () => null };
  return undefined;
});
const { SuggestionCardStack } = require('../../../src/features/suggestions/components/SuggestionCardStack.tsx');

const flatten = styles => Object.assign({}, ...[styles].flat(Infinity).filter(Boolean));
const cardsView = tree => tree.props.children[0];
const cardViews = tree => cardsView(tree).props.children;
const dots = tree => tree.props.children[1].props.children;
// 보간 설정에서 현재 위치의 값을 읽는다. 위치는 항상 꺾이는 지점(0.5 단위) 위에 둔다.
const current = ({ value, config }) => config.outputRange[config.inputRange.indexOf(value.value)];
const offsetX = view => current(flatten(view.props.style).transform[0].translateX);
const zIndexes = tree => cardViews(tree).map(view => flatten(view.props.style).zIndex);

async function mountStack(t, front = 0) {
  const changes = [];
  const props = {
    count: 3, front, cardLabel: index => `Show ${index + 1}`,
    renderCard: (index, isFront) => `card ${index}${isFront ? ' front' : ''}`,
    onFrontChange: index => changes.push(index),
  };
  const stack = await renderHook(t, input => SuggestionCardStack(input), { props });
  const drag = async (gesture) => {
    await act(async () => {
      cardsView(stack.current).props.onPanResponderGrant();
      cardsView(stack.current).props.onPanResponderMove(null, gesture);
    });
  };
  const release = async (gesture) => {
    await act(async () => cardsView(stack.current).props.onPanResponderRelease(null, gesture));
    await act(async () => animations.at(-1).complete());
  };
  // 부모가 받은 맨 위 카드 번호를 다시 내려 준다.
  const follow = async () => { if (changes.length) await stack.rerender({ ...props, front: changes.at(-1) }); };
  return { stack, changes, props, drag, release, follow };
}
beforeEach(() => { animations.length = 0; });

test('맨 위 카드는 가운데, 다음 카드는 오른쪽, 이전 카드는 왼쪽에 놓이고 맨 위 카드만 조작할 수 있다', async t => {
  const { stack } = await mountStack(t);
  const views = cardViews(stack.current);
  assert.equal(offsetX(views[0]), 0);
  assert.ok(offsetX(views[1]) > 0);
  assert.ok(offsetX(views[2]) < 0);
  assert.deepEqual(zIndexes(stack.current), [2, 1, 1]);
  assert.deepEqual(views.map(view => view.props.pointerEvents), ['auto', 'none', 'none']);
  assert.deepEqual(views.map(view => view.props['aria-hidden']), [false, true, true]);
  assert.deepEqual(views.map(view => view.props.children[0]), ['card 0 front', 'card 1', 'card 2']);
});

test('세로로 끄는 동작과 짧은 움직임은 가져가지 않아 카드 안 스크롤이 유지된다', async t => {
  const { stack } = await mountStack(t);
  const claims = gesture => cardsView(stack.current).props.onMoveShouldSetPanResponder(null, gesture);
  assert.equal(claims({ dx: 5, dy: 80 }), false);
  assert.equal(claims({ dx: 30, dy: 25 }), false);
  assert.equal(claims({ dx: 8, dy: 0 }), false);
  assert.equal(claims({ dx: -30, dy: 5 }), true);
  assert.equal(claims({ dx: 30, dy: -5 }), true);
  assert.equal(cardsView(stack.current).props.onPanResponderTerminationRequest(), false);
});

test('왼쪽으로 절반 넘게 끌어 놓으면 오른쪽 카드가, 오른쪽으로 끌면 왼쪽 카드가 맨 위로 온다', async t => {
  const { stack, changes, drag, release, follow } = await mountStack(t);
  await drag({ dx: -100, dy: 0, vx: 0 });
  await release({ dx: -100, dy: 0, vx: 0 });
  assert.deepEqual(changes, [1]);
  assert.equal(animations.at(-1).config.toValue, 1);
  await follow();
  assert.deepEqual(zIndexes(stack.current), [1, 2, 1]);
  await drag({ dx: 120, dy: 0, vx: 0 });
  await release({ dx: 120, dy: 0, vx: 0 });
  await follow();
  await drag({ dx: 120, dy: 0, vx: 0 });
  await release({ dx: 120, dy: 0, vx: 0 });
  // 첫 카드에서 왼쪽 카드로 넘어가면 세 번째 카드다.
  assert.deepEqual(changes, [1, 0, 2]);
});

test('조금만 끌다 놓으면 제자리로 돌아오고, 짧아도 빠르게 튕기면 넘어간다', async t => {
  const { changes, drag, release } = await mountStack(t);
  await drag({ dx: -40, dy: 0, vx: 0 });
  await release({ dx: -40, dy: 0, vx: -0.1 });
  assert.equal(animations.at(-1).config.toValue, 0);
  assert.deepEqual(changes, []);
  await drag({ dx: -40, dy: 0, vx: -0.9 });
  await release({ dx: -40, dy: 0, vx: -0.9 });
  assert.deepEqual(changes, [1]);
});

test('끄는 도중 절반을 넘으면 다가오는 카드가 위로 올라오고, 한 번에 한 장까지만 넘어간다', async t => {
  const { stack, drag, release, changes } = await mountStack(t);
  await drag({ dx: -60, dy: 0, vx: 0 });
  assert.deepEqual(zIndexes(stack.current), [2, 1, 1]);
  await drag({ dx: -120, dy: 0, vx: 0 });
  assert.deepEqual(zIndexes(stack.current), [1, 2, 1]);
  await drag({ dx: -900, dy: 0, vx: 0 });
  await release({ dx: -900, dy: 0, vx: -3 });
  assert.equal(animations.at(-1).config.toValue, 1);
  assert.deepEqual(changes, [1]);
});

test('제스처를 빼앗기면 제자리로 돌아온다', async t => {
  const { stack, changes, drag } = await mountStack(t);
  await drag({ dx: -150, dy: 0, vx: 0 });
  await act(async () => cardsView(stack.current).props.onPanResponderTerminate());
  await act(async () => animations.at(-1).complete());
  assert.equal(animations.at(-1).config.toValue, 0);
  assert.deepEqual(changes, []);
});

test('자리 버튼을 누르면 그 카드를 요청하고, 가까운 방향으로 돌려 맨 위에 올린다', async t => {
  const { stack, changes, props } = await mountStack(t);
  assert.deepEqual(dots(stack.current).map(dot => dot.props.accessibilityLabel), ['Show 1', 'Show 2', 'Show 3']);
  assert.deepEqual(dots(stack.current).map(dot => dot.props.accessibilityState.selected), [true, false, false]);
  await act(async () => dots(stack.current)[2].props.onPress());
  assert.deepEqual(changes, [2]);
  await stack.rerender({ ...props, front: 2 });
  // 첫 카드에서 세 번째 카드는 왼쪽으로 한 칸이다.
  assert.equal(animations.at(-1).config.toValue, -1);
  await act(async () => animations.at(-1).complete());
  assert.deepEqual(zIndexes(stack.current), [1, 1, 2]);
  assert.equal(offsetX(cardViews(stack.current)[2]), 0);
  assert.deepEqual(dots(stack.current).map(dot => dot.props.accessibilityState.selected), [false, false, true]);
});
