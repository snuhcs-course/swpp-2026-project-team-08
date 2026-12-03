// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// Changed: Verify three sheet heights, collapsed filters, navigation, and meal actions
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: 시트 높이·내비게이션 및 스택 터치 좌표 배치 검증
// AI-generated with GPT-6, 2026-11-22, reviewed by Haechan Jung
// Changed: Unit 테스트를 담당 기능·공통 컴포넌트 폴더로 이동
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 음식 결과 필터 버튼·펼침 패널·선택 전달과 빈 결과 안내 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { React, act, renderHook } = require('../../helpers/react-harness.cjs');
const { renderToStaticMarkup } = require('react-dom/server');
const { mockModules } = require('../../helpers/mock-modules.cjs');

for (const extension of ['.svg', '.png']) {
  require.extensions[extension] = (module, filename) => { module.exports = filename; };
}

const platform = { OS: 'ios' };
function primitive(tag) {
  return ({ children, onPress, testID }) => React.createElement(tag, {
    onClick: onPress, 'data-testid': testID,
  }, children);
}
mockModules(name => {
  if (name === 'react-native') return {
    Platform: platform,
    View: primitive('div'), Text: primitive('span'), Pressable: primitive('button'),
    TextInput: primitive('input'),
    ScrollView: primitive('section'), ActivityIndicator: primitive('progress'),
    RefreshControl: () => null,
    StyleSheet: { create: styles => styles, absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } },
    useWindowDimensions: () => ({ height: 844, width: 390 }),
  };
  if (name === 'react-native-safe-area-context') return {
    useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
  };
  if (name === 'react-native-screens') return {
    ScreenStack: primitive('main'), ScreenStackItem: primitive('article'),
    FullWindowOverlay: primitive('aside'),
  };
  if (name === '@expo/vector-icons') return { Feather: () => null };
  if (name.startsWith('@expo/vector-icons/')) return () => null;
  if (name === 'expo-image') return { Image: () => null };
  return undefined;
});
const { MealLogSheetLayout } = require('../../../src/features/meal-log/components/MealLogSheetLayout.native.tsx');
const { MealLogList } = require('../../../src/features/meal-log/components/MealLogList.tsx');
const { OutcomeFilterPanel } = require('../../../src/features/meal-log/components/OutcomeFilterPanel.tsx');
const { copyFor } = require('../../../src/util/strings.ts');
const noop = () => {};
const s = copyFor('en');
const defaults = {
  language: 'en', records: [], query: '', hasMeals: false,
  minimum: false, onFiltersLayout: noop,
  search: '', fromLabel: 'From all meal records', unreviewedOnly: false,
  onSearch: noop, onSubmitSearch: noop, onToggleUnreviewed: noop,
  outcomes: [], onToggleOutcome: noop, onClearOutcomes: noop,
  loading: false, error: false,
  onRefresh: noop, onOpenMeal: noop, onGoCheckin: noop,
};

function sheetScreen(tree) {
  return tree.props.children.props.children[1];
}

test('native sheet waits for layout, leaves controls interactive, and closes on blur', async t => {
  const calendar = React.createElement('div', null, 'Calendar');
  const props = { children: calendar, sheet: 'Meals', controlsHeight: 480, filtersHeight: 72, onMinimumChange: noop, active: true, onBack: noop };
  const hook = await renderHook(t, input => MealLogSheetLayout(input), { props });
  assert.equal(sheetScreen(hook.current), false);
  await act(async () => hook.current.props.onLayout({ nativeEvent: { layout: { height: 740 } } }));
  const screen = sheetScreen(hook.current);
  assert.equal(screen.props.stackPresentation, 'formSheet');
  assert.equal(screen.props.sheetLargestUndimmedDetentIndex, 'last');
  assert.equal(screen.props.sheetGrabberVisible, true);
  assert.equal(screen.props.sheetAllowedDetents.length, 3);
  assert.equal(screen.props.sheetAllowedDetents[0], (28 + 72 + 12 + 60) / 800);
  assert.equal(screen.props.sheetInitialDetentIndex, 0);
  assert.equal(screen.props.sheetAllowedDetents[2], 0.9);
  assert.equal(screen.props.sheetAllowedDetents[1], 270 / 800);
  assert.equal(hook.current.props.children.props.children[0].props.children, calendar);
  await hook.rerender({ ...props, active: false });
  assert.equal(sheetScreen(hook.current), false);
  await hook.rerender(props);
  assert.equal(sheetScreen(hook.current).props.children, 'Meals');
});

test('Android uses its stack height and long calendars retain a usable compact sheet', async t => {
  platform.OS = 'android';
  t.after(() => { platform.OS = 'ios'; });
  const props = { children: 'Calendar', sheet: 'Meals', controlsHeight: 900, filtersHeight: 72, onMinimumChange: noop, active: true, onBack: noop };
  const hook = await renderHook(t, input => MealLogSheetLayout(input), { props });
  await act(async () => hook.current.props.onLayout({ nativeEvent: { layout: { height: 700 } } }));
  // Both native screens must overlap in Yoga as well as in Android's ScreenStack.
  // Otherwise the sheet's measured press region includes the calendar's full height.
  for (const screen of hook.current.props.children.props.children) {
    assert.deepEqual(screen.props.style, { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 });
  }
  assert.equal(sheetScreen(hook.current).props.sheetAllowedDetents[0], (28 + 72 + 12) / 700);
  assert.equal(sheetScreen(hook.current).props.sheetAllowedDetents[1], 270 / 700);
});

test('loading and errors take precedence over an empty sheet', () => {
  const loading = renderToStaticMarkup(React.createElement(MealLogList, { ...defaults, loading: true }));
  assert.match(loading, /<progress/);
  assert.ok(!loading.includes(s.mealLog.emptyTitle));
  const error = renderToStaticMarkup(React.createElement(MealLogList, { ...defaults, error: true }));
  assert.ok(error.includes(s.mealLog.loadFailed));
  assert.ok(error.includes(s.common.retry));
  assert.ok(!error.includes(s.mealLog.emptyTitle));
});

test('empty history offers check-in and an unmatched search displays its query', () => {
  const empty = renderToStaticMarkup(React.createElement(MealLogList, defaults));
  assert.ok(empty.includes(s.mealLog.emptyTitle));
  assert.ok(empty.includes(s.mealLog.goToCheckin));
  const search = renderToStaticMarkup(React.createElement(MealLogList, {
    ...defaults, query: 'Carrot', hasMeals: true,
  }));
  assert.ok(search.includes(s.mealLog.noMatchingTitle));
  assert.ok(search.includes('Carrot'));
  assert.ok(!search.includes(s.mealLog.goToCheckin));
});

test('populated sheet preserves review badges and navigation without gesture refresh', async t => {
  const opened = [];
  const records = [
    { id: '1', title: 'Dinner', foods: 'Carrot', photoUri: null, awaiting: true },
    { id: '2', title: 'Lunch', foods: 'Rice', photoUri: null, awaiting: false },
  ];
  const hook = await renderHook(t, () => MealLogList({
    ...defaults, records, hasMeals: true, onOpenMeal: id => opened.push(id),
  }));
  const list = hook.current;
  assert.equal(list.props.nestedScrollEnabled, true);
  list.props.children[1][0].props.onPress();
  assert.deepEqual(opened, ['1']);
  assert.equal(list.props.refreshControl, undefined);
  const html = renderToStaticMarkup(list);
  assert.ok(html.includes(s.mealLog.awaitingReview));
  assert.ok(html.includes(s.mealLog.reviewed));
});


test('search and date/review filters stay at the top of the meal sheet and retain their actions', async t => {
  const actions = [];
  const hook = await renderHook(t, () => MealLogList({
    ...defaults, search: 'Carrot', fromLabel: 'Oct 27', unreviewedOnly: true,
    onSearch: value => actions.push(value),
    onSubmitSearch: () => actions.push('submit'),
    onToggleUnreviewed: () => actions.push('toggle'),
  }));
  const list = hook.current;
  assert.deepEqual(list.props.stickyHeaderIndices, [0]);
  const header = list.props.children[0];
  const [search, filters] = header.props.children[0].props.children;
  const [input, searchButton] = search.props.children;
  assert.equal(input.props.value, 'Carrot');
  assert.equal(filters.props.children[0].props.children, 'Oct 27');
  const checkbox = filters.props.children[1];
  assert.deepEqual(checkbox.props.accessibilityState, { checked: true });
  input.props.onChangeText('Rice');
  input.props.onSubmitEditing();
  searchButton.props.onPress();
  checkbox.props.onPress();
  assert.deepEqual(actions, ['Rice', 'submit', 'submit', 'toggle']);
  await act(async () => input.props.onFocus());
  assert.equal(hook.current.props.children[0].props.children[0].props.children[0].props.children[0].props.value, 'Carrot');
});


test('필터 버튼을 누르면 음식 결과 패널이 펼쳐지고, 칩 네 개가 선택 상태와 누른 결과를 전달하며 다시 누르면 접힌다', async t => {
  const toggled = [];
  const hook = await renderHook(t, () => MealLogList({
    ...defaults, hasMeals: true, outcomes: ['tasted'], onToggleOutcome: outcome => toggled.push(outcome),
    onClearOutcomes: () => toggled.push('clear'),
  }));
  const filters = () => hook.current.props.children[0].props.children[0].props.children;
  const button = () => filters()[1].props.children[2];
  // 접혀 있어도 버튼이 고른 결과 수를 보여 준다.
  assert.equal(filters()[2], null);
  assert.equal(button().props.accessibilityLabel, s.mealLog.outcomeFilter);
  assert.deepEqual(button().props.accessibilityState, { expanded: false });
  assert.equal(button().props.children[1].props.children.props.children, 1);
  await act(async () => button().props.onPress());
  assert.deepEqual(button().props.accessibilityState, { expanded: true });
  const panel = OutcomeFilterPanel(filters()[2].props);
  assert.equal(panel.props.accessibilityLabel, s.mealLog.outcomeFilter);
  const [heading, chipRow] = panel.props.children;
  assert.equal(heading.props.children[0].props.children, s.mealLog.outcomeFilterTitle);
  const chips = chipRow.props.children;
  assert.deepEqual(chips.map(chip => [chip.key, chip.props.accessibilityRole, chip.props.accessibilityState.checked,
    chip.props.children.props.children]), [
    ['eaten', 'checkbox', false, 'Eaten'], ['tasted', 'checkbox', true, 'Tasted'],
    ['untouched', 'checkbox', false, 'Untouched'], ['unclear', 'checkbox', false, 'Unclear'],
  ]);
  chips[2].props.onPress();
  chips[1].props.onPress();
  heading.props.children[1].props.onPress();
  assert.deepEqual(toggled, ['untouched', 'tasted', 'clear']);
  await act(async () => button().props.onPress());
  assert.equal(filters()[2], null);
});

test('고른 결과가 없으면 필터 버튼에 개수가 없고 패널에 해제 버튼이 없다', async t => {
  const hook = await renderHook(t, () => MealLogList({ ...defaults, hasMeals: true }));
  const button = hook.current.props.children[0].props.children[0].props.children[1].props.children[2];
  assert.equal(button.props.children[1], null);
  const panel = OutcomeFilterPanel({ language: 'en', outcomes: [], onToggle: noop, onClear: noop });
  assert.equal(panel.props.children[0].props.children[1], null);
});

test('결과 필터에 맞는 식사가 없으면 결과 필터 안내를 표시하고, 맞는 식사가 있으면 개수를 표시한다', () => {
  const none = renderToStaticMarkup(React.createElement(MealLogList, {
    ...defaults, hasMeals: true, outcomes: ['unclear'],
  }));
  assert.ok(none.includes(s.mealLog.noMatchingTitle));
  assert.ok(none.includes(s.mealLog.noMatchingOutcomeBody));
  assert.ok(!none.includes(s.mealLog.goToCheckin));
  const records = [{ id: '1', title: 'Dinner', foods: 'Carrot', photoUri: null, awaiting: false }];
  const some = renderToStaticMarkup(React.createElement(MealLogList, {
    ...defaults, hasMeals: true, outcomes: ['eaten'], records,
  }));
  assert.ok(some.includes(s.mealLog.mealCount(1)));
  assert.ok(!some.includes(s.mealLog.noMatchingTitle));
});

test('minimum height shows just the filter rows until the sheet expands', async t => {
  const records = [{ id: '1', title: 'Dinner', foods: 'Carrot', photoUri: null, awaiting: true }];
  const hook = await renderHook(t, input => MealLogList(input), {
    props: { ...defaults, records, minimum: true, query: 'Carrot' },
  });
  assert.equal(hook.current.props.scrollEnabled, false);
  const minimum = renderToStaticMarkup(hook.current);
  assert.ok(minimum.includes('From all meal records'));
  assert.ok(!minimum.includes('Dinner'));
  await hook.rerender({ ...defaults, records, minimum: false });
  assert.equal(hook.current.props.scrollEnabled, true);
  assert.ok(renderToStaticMarkup(hook.current).includes('Dinner'));
});

test('detent changes switch minimum mode and measured filters resize the minimum height', async t => {
  const changes = [];
  const props = { children: 'Calendar', sheet: 'Meals', controlsHeight: 480, filtersHeight: 72,
    active: true, onBack: noop, onMinimumChange: minimum => changes.push(minimum) };
  const hook = await renderHook(t, input => MealLogSheetLayout(input), { props });
  await act(async () => hook.current.props.onLayout({ nativeEvent: { layout: { height: 740 } } }));
  const screen = sheetScreen(hook.current);
  screen.props.onSheetDetentChanged({ nativeEvent: { index: 1, isStable: true } });
  screen.props.onSheetDetentChanged({ nativeEvent: { index: 2, isStable: true } });
  screen.props.onSheetDetentChanged({ nativeEvent: { index: 0, isStable: true } });
  assert.deepEqual(changes, [false, false, true]);
  const previousMinimum = screen.props.sheetAllowedDetents[0];
  await hook.rerender({ ...props, filtersHeight: 100 });
  assert.ok(sheetScreen(hook.current).props.sheetAllowedDetents[0] > previousMinimum);
});

test('iOS navigation stays above the native sheet without hiding accessible content', async t => {
  const { BottomNavigationOverlay } = require('../../../src/components/BottomNavigationOverlay.native.tsx');
  const navigation = React.createElement('nav', null, 'Navigation');
  const hook = await renderHook(t, input => BottomNavigationOverlay(input), {
    props: { overSheet: true, children: navigation },
  });
  const [spacer, overlay] = hook.current.props.children;
  assert.equal(spacer.props.style.height, 94);
  assert.equal(overlay.props.unstable_accessibilityContainerViewIsModal, false);
  assert.equal(overlay.props.children.props.children, navigation);
  await hook.rerender({ overSheet: false, children: navigation });
  assert.equal(hook.current.props.children, navigation);
});
