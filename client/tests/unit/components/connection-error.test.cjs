// AI-generated with GPT-6, 2026-11-30, reviewed by Haechan Jung
// Changed: 연결 안내의 언어·재시도 상태·부수 효과 없는 Alert 검증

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
const { showConnectionErrorAlert } = require('../../../src/components/showConnectionErrorAlert.ts');
const { AppButton } = require('../../../src/components/AppButton.tsx');

test('connection failure shows localized guidance without requiring a retry action', () => {
  for (const [language, message] of [
    ['ko', '네트워크 연결을 확인해주세요'],
    ['en', 'Please check your network connection.'],
  ]) {
    const html = renderToStaticMarkup(React.createElement(ConnectionErrorView, { language }));
    assert.ok(html.includes(message));
    assert.ok(!html.includes('<button'));
  }
});

test('retry requires a user action and is disabled while a request is pending', () => {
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

test('native alert uses one confirmation button without navigation or data callbacks', () => {
  showConnectionErrorAlert('ko');
  showConnectionErrorAlert('en');
  assert.deepEqual(alerts, [
    ['연결할 수 없어요', '네트워크 연결을 확인해주세요', [{ text: '확인' }]],
    ['Unable to connect', 'Please check your network connection.', [{ text: 'OK' }]],
  ]);
});
