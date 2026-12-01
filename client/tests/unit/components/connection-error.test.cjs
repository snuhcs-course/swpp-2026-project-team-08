// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 연결 안내와 중복 식사 Alert의 언어·확인 동작 검증

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { React, renderToStaticMarkup, findElement } = require('../../helpers/static-view.cjs');
const { mockModules } = require('../../helpers/mock-modules.cjs');
const native = require('react-native');
const alerts = [];
mockModules(name => name === 'react-native'
  ? { ...native, Alert: { alert: (...args) => alerts.push(args) } }
  : undefined);

const { ConnectionErrorView } = require('../../../src/components/ConnectionErrorView.tsx');
const { showRequestFailureAlert } = require('../../../src/components/showRequestFailureAlert.ts');
const { AppButton } = require('../../../src/components/AppButton.tsx');

test('재시도 동작이 없어도 선택한 언어로 연결 실패 안내를 표시한다', () => {
  for (const [language, message] of [
    ['ko', '네트워크 연결을 확인해주세요'],
    ['en', 'Please check your network connection.'],
  ]) {
    const html = renderToStaticMarkup(React.createElement(ConnectionErrorView, { language }));
    assert.ok(html.includes(message));
    assert.ok(!html.includes('<button'));
  }
});

test('사용자가 버튼을 눌러야 재시도하고 요청 중에는 버튼을 비활성화한다', () => {
  let retries = 0;
  const props = { language: 'ko', onRetry: () => { retries += 1; } };
  const button = findElement(ConnectionErrorView(props), node => node.type === AppButton);
  assert.equal(retries, 0);
  button.props.onPress();
  assert.equal(retries, 1);

  const pending = findElement(ConnectionErrorView({ ...props, retrying: true }), node => node.type === AppButton);
  assert.equal(AppButton(pending.props).props.disabled, true);
  assert.equal(pending.props.label, '다시 시도 중…');
  assert.equal(retries, 1);
});

test('시스템 Alert는 공통 확인 문구로 안내를 닫는다', () => {
  showRequestFailureAlert('ko', 'connection');
  assert.equal(alerts[0][2].length, 1);
  alerts[0][2][0].onPress();
  showRequestFailureAlert('en', 'connection');
  assert.deepEqual(alerts.map(([title, message, buttons]) => [title, message, buttons[0].text]), [
    ['연결할 수 없어요', '네트워크 연결을 확인해주세요', '확인'],
    ['Unable to connect', 'Please check your network connection.', 'OK'],
  ]);
  alerts[1][2][0].onPress();
});


test('이미 저장된 식사 안내는 공통 확인 버튼을 누른 뒤 완료된다', async () => {
  const { showAlreadySavedAlert } = require('../../../src/components/showAlreadySavedAlert.ts');
  for (const [language, message, confirm] of [
    ['ko', '이미 저장된 식사입니다.', '확인'],
    ['en', 'This meal has already been saved.', 'OK'],
  ]) {
    let confirmed = false;
    const dismissed = showAlreadySavedAlert(language).then(() => { confirmed = true; });
    const [title, , buttons, options] = alerts.at(-1);
    assert.equal(title, message);
    assert.equal(buttons[0].text, confirm);
    assert.equal(options.cancelable, false);
    await Promise.resolve();
    assert.equal(confirmed, false);
    buttons[0].onPress();
    await dismissed;
    assert.equal(confirmed, true);
  }
});
