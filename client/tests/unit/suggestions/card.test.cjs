// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// Changed: Verify flat card text, flip cancellation, and native swipe spring recovery
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: 카드 스와이프의 소유권 유지와 세로 스크롤 보존 검증
// Runs the real card and React hooks; native views and animation completion are controlled.
// AI-generated with GPT-6, 2026-11-22, reviewed by Haechan Jung
// Changed: Unit 테스트를 담당 기능·공통 컴포넌트 폴더로 이동
// AI-generated with GPT-6, Claude Opus 5.5, 2026-11-28, reviewed by Haechan Jung, Jaemin Kim
// Changed: 홈 추천의 양면별 내용(앞면 제목 Suggestion)과 카드 동작 검증
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 카드 뒷면 준비 방법을 preparationMethod 필드로 검증
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 스와이프 검증 삭제, 드래그 처리 없음과 스택 자리 표시 검증
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook } = require('../../helpers/react-harness.cjs');
const { mockModules } = require('../../helpers/mock-modules.cjs');

const animations = [];
class Value {
  constructor(value) { this.value = value; }
  setValue(value) { this.value = value; }
  interpolate(config) { return { value: this, config }; }
}
function timing(value, config) {
  const animation = {
    value, config,
    start(callback) {
      if (value.__isNative && !config.useNativeDriver) {
        throw new Error('Cannot run a JS animation on a native animated value');
      }
      if (config.useNativeDriver) value.__isNative = true;
      this.callback = callback;
      animations.push(this);
    },
    complete(finished = true) {
      if (finished) value.setValue(config.toValue);
      this.callback?.({ finished });
    },
    stop() { this.stopped = true; this.complete(false); },
  };
  return animation;
}
for (const extension of ['.svg', '.png']) {
  require.extensions[extension] = (module, filename) => { module.exports = filename; };
}
mockModules(name => {
  if (name === 'react-native') return {
    Animated: { Value, timing, View: 'animated-view' },
    View: 'view', Text: 'text', Pressable: 'pressable', ScrollView: 'scroll-view',
    StyleSheet: { create: styles => styles },
  };
  if (name === '@expo/vector-icons') return { Feather: () => null };
  if (name.startsWith('@expo/vector-icons/')) return () => null;
  if (name === 'expo-image') return { Image: () => null };
  return undefined;
});
const { RecommendationCard } = require('../../../src/features/suggestions/components/RecommendationCard.tsx');
const defaults = {
  item: {
    id: '1', ingredients: ['Flour', 'Water'],
    whatToTry: 'Bread', whyThisMayHelp: 'A familiar texture.',
    preparationMethod: 'Use a separate spot on the plate.',
  },
  language: 'en', position: '2 of 3', disabled: false,
};
const face = tree => tree.props.children;
const surface = tree => face(tree).props.children[0];
const content = tree => face(tree).props.children[1];
const body = tree => content(tree).props.children[1];
const flipButton = tree => content(tree).props.children[2];
const showingDetails = tree => body(tree).props.children.props.accessibilityLabel === 'Tap to see suggestion';
const flatten = styles => Object.assign({}, ...[styles].flat(Infinity).filter(Boolean));
function assertTextOutside3D(tree, inside3D = false) {
  if (Array.isArray(tree)) {
    tree.forEach(child => assertTextOutside3D(child, inside3D));
    return;
  }
  if (!tree?.props) return;
  const transform = flatten(tree.props.style).transform ?? [];
  const transformed = inside3D || transform.some(part => 'perspective' in part || 'rotateY' in part);
  if (tree.type === 'text' || typeof tree.type === 'function') {
    assert.equal(transformed, false, 'Text and suggestion content must never inherit a 3D transform');
  }
  assertTextOutside3D(tree.props.children, transformed);
}
function contentOpacity(tree) {
  const { value, config } = content(tree).props.style.opacity;
  return config.outputRange[config.inputRange.indexOf(value.value)];
}
beforeEach(() => { animations.length = 0; });

test('both card sides keep text outside 3D transforms throughout repeated flips', async t => {
  const card = await renderHook(t, props => RecommendationCard(props), { props: defaults });
  const initialBody = body(card.current);
  assertTextOutside3D(card.current);
  assert.equal(contentOpacity(card.current), 1);
  assert.equal(showingDetails(card.current), false);
  for (const details of [true, false, true, false]) {
    await act(async () => flipButton(card.current).props.onPress());
    assertTextOutside3D(card.current);
    assert.equal(flatten(surface(card.current).props.style).transform[0].perspective, 1000);
    assert.equal(surface(card.current).props.children, undefined);
    const outgoing = animations.at(-1);
    await act(async () => outgoing.complete());
    assert.equal(showingDetails(card.current), details);
    assert.equal(content(card.current).props.children[0].props.children, '2 of 3');
    const [heading, sections] = body(card.current).props.children.props.children;
    assert.equal(heading.props.children, details ? 'Preparation tip' : 'Suggestion');
    assert.deepEqual(sections.map(section => section.props.children.map(text => text.props.children)), details
      ? [['Ingredient', 'Flour, Water'], ['Preparation method', defaults.item.preparationMethod]]
      : [['What to try', defaults.item.whatToTry], ['Why this may help', defaults.item.whyThisMayHelp]]);
    assertTextOutside3D(card.current);
    assert.equal(contentOpacity(card.current), 0);
    await act(async () => animations.at(-1).complete());
    assertTextOutside3D(card.current);
    assert.equal(contentOpacity(card.current), 1);
    assert.deepEqual(flatten(surface(card.current).props.style).transform, []);
    assert.equal(body(card.current).type, initialBody.type);
    assert.equal(body(card.current).key, initialBody.key);
  }
});

test('rapid taps start one flip and disabled cards ignore taps', async t => {
  const card = await renderHook(t, props => RecommendationCard(props), { props: defaults });
  const tap = flipButton(card.current).props.onPress;
  await act(async () => { tap(); tap(); tap(); });
  assert.equal(animations.length, 1);
  await act(async () => animations[0].complete());
  await act(async () => flipButton(card.current).props.onPress());
  assert.equal(animations.length, 2);
  await act(async () => animations[1].complete());
  await card.rerender({ ...defaults, disabled: true });
  await act(async () => flipButton(card.current).props.onPress());
  assert.equal(animations.length, 2);
  assert.equal(showingDetails(card.current), true);
});

test('an interrupted flip clears the transform and allows another flip', async t => {
  const card = await renderHook(t, props => RecommendationCard(props), { props: defaults });
  for (const interruptIncoming of [false, true]) {
    await act(async () => flipButton(card.current).props.onPress());
    if (interruptIncoming) await act(async () => animations.at(-1).complete());
    await act(async () => animations.at(-1).complete(false));
    assertTextOutside3D(card.current);
    assert.equal(contentOpacity(card.current), 1);
    assert.equal(showingDetails(card.current), interruptIncoming);
    assert.equal(animations.at(-1).value.value, 0);
  }
});

test('unmount stops the flip and ignores its late completion', async t => {
  const { React } = require('../../helpers/react-harness.cjs');
  let setVisible;
  function Wrapper({ children }) {
    const [visible, update] = React.useState(true);
    setVisible = update;
    return visible ? children : null;
  }
  const card = await renderHook(t, () => RecommendationCard(defaults), {
    wrapper: children => React.createElement(Wrapper, null, children),
  });
  await act(async () => flipButton(card.current).props.onPress());
  const outgoing = animations.at(-1);
  await act(async () => setVisible(false));
  assert.equal(outgoing.stopped, true);
  await act(async () => outgoing.complete());
  assert.equal(animations.length, 1);
});

test('the card has no drag handlers, so saving and dismissing happen only through the screen buttons', async t => {
  const card = await renderHook(t, props => RecommendationCard(props), { props: defaults });
  const draggable = [];
  (function visit(node) {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node?.props) return;
    if (Object.keys(node.props).some(key => /^on(PanResponder|MoveShouldSet|StartShouldSet|Responder)/.test(key))) draggable.push(node);
    visit(node.props.children);
  })(card.current);
  assert.deepEqual(draggable, []);
  assert.equal(flatten(face(card.current).props.style).transform, undefined);
  assert.equal(flipButton(card.current).props.children.props.children, 'Tap for food preparation tip');
});

test('a press that moved like a drag does not flip the card, while a still press does', async t => {
  const card = await renderHook(t, props => RecommendationCard(props), { props: defaults });
  const at = (pageX, pageY) => ({ nativeEvent: { pageX, pageY } });
  for (const pressable of [body(card.current).props.children, flipButton(card.current)]) {
    // 가로로 끌어 넘기거나 세로로 스크롤한 뒤 손을 뗀 경우.
    for (const [x, y] of [[40, 300], [200, 360]]) {
      await act(async () => { pressable.props.onPressIn(at(200, 300)); pressable.props.onPress(at(x, y)); });
      assert.equal(animations.length, 0);
    }
  }
  await act(async () => {
    flipButton(card.current).props.onPressIn(at(200, 300));
    flipButton(card.current).props.onPress(at(204, 303));
  });
  assert.equal(animations.length, 1);
});
