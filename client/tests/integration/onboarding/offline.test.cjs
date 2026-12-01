// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: Alert 없는 오프라인 진입·초안 유지·가입 복구·계정 불일치 검증

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { act, waitFor, mountDraft, mountCompletion, click, control, enter, input } = require('../../helpers/onboarding-screen.cjs');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { emptyDraft } = require('../../../src/features/onboarding/types.ts');
const { readDraft } = require('../../../src/data/storage/onboardingDraftStorage.ts');
const { saveProfile, saveIncompleteOnboarding, readProfile } = require('../../../src/data/storage/profileStorage.ts');
const { fromOnboardingResponse } = require('../../../src/data/api/onboardingApi.ts');
const { profileResponse } = require('../../fixtures/account-profile.cjs');

const offline = () => { throw new TypeError('Network request failed'); };
const button = (app, label) => control(app, 'button', label);

test('완료 프로필을 저장한 계정은 오프라인 재진입 시 Alert 없이 홈으로 이동한다', async t => {
  const notices = [];
  t.after(subscribeRequestFailures(kind => notices.push(kind)));
  await saveProfile(fromOnboardingResponse(profileResponse(), { id: '1', email: 'parent@example.com', fullName: 'Parent' }));
  const app = await mountDraft(t, undefined, {
    initialPath: '/', completion: true, loadProfile: offline, waitUntilReady: false,
  });
  await waitFor(() => app.pathname === '/home' && app.container.textContent.includes('Log this meal'));
  assert.equal(app.profile.childName, 'Child 1');
  assert.deepEqual(notices, []);
  assert.notEqual(button(app, 'Log this meal').getAttribute('aria-disabled'), 'true');
});

test('로그인 정보만 있고 서버 연결이 실패하면 온보딩 첫 단계로 이동한다', async t => {
  const app = await mountDraft(t, undefined, { initialPath: '/', loadProfile: offline, waitUntilReady: false });
  await waitFor(() => app.pathname === '/onboarding/consent' && app.current.ready);
  assert.equal(app.profile, null);
  assert.equal(app.current.loadError, false);
  assert.equal(app.current.draft.step, 'consent');
  assert.equal(app.current.draft.caregiverEmail, 'parent@example.com');
  assert.ok(button(app, 'Continue'));
  assert.ok(!app.container.textContent.includes('Start setup'));
  assert.ok(!app.container.textContent.includes('Please check your network connection.'));
});

test('시작 시 저장된 프로필 계정이 다르면 프로필을 지우고 로그인 화면으로 이동한다', async t => {
  await saveProfile(fromOnboardingResponse(profileResponse('2'), { id: '2', email: 'other@example.com', fullName: 'Other' }));
  const app = await mountDraft(t, undefined, { initialPath: '/', loadProfile: offline, waitUntilReady: false });
  await waitFor(() => app.pathname === '/login' && app.container.textContent.includes('Welcome back'));
  assert.equal(await readProfile(), null);
  assert.equal(app.profile, null);
  await click(button(app, 'New here? Create an account'));
  await waitFor(() => app.pathname === '/onboarding/account');
  assert.ok(input(app, 'Email'));
});

test('온보딩 미완료 계정은 오프라인에서 입력과 단계 이동을 저장하고 재진입 시 복원한다', async t => {
  await saveIncompleteOnboarding('1');
  const app = await mountDraft(t, {
    ...emptyDraft(), step: 'child', caregiverName: 'Parent', caregiverEmail: 'parent@example.com',
    consent: { accountPrivacy: true, photoAnalysis: true, aiTraining: false },
    ageRange: 'AGE_4_5',
  }, { loadProfile: offline });
  await enter(app, 'Nickname', 'Offline child');
  await click(button(app, 'Continue'));
  await waitFor(() => app.pathname === '/onboarding/allergies' && app.current.saveStatus === 'saved');
  const saved = await readDraft();
  assert.equal(saved.childName, 'Offline child');
  assert.equal(saved.step, 'allergies');
  assert.equal(Object.hasOwn(saved, 'password'), false);
  await app.unmount();

  const reopened = await mountDraft(t, undefined, { initialPath: '/', loadProfile: offline });
  await click(button(reopened, 'Resume setup'));
  await waitFor(() => reopened.pathname === '/onboarding/allergies');
  assert.equal(reopened.current.draft.childName, 'Offline child');
  assert.equal(reopened.profile, null);
});

test('온보딩 최종 제출이 연결 실패하면 검토 화면과 초안을 유지하고 완료 처리하지 않는다', async t => {
  const app = await mountCompletion(t, {
    caregiverName: 'Parent', caregiverEmail: 'parent@example.com', childName: 'Offline child', ageRange: 'AGE_4_5',
    consent: { accountPrivacy: true, photoAnalysis: true, aiTraining: false }, allergies: ['none'],
  }, offline);
  const before = structuredClone(app.current.draft);
  await click(button(app, 'Looks good'));
  await waitFor(() => app.current.saveStatus === 'error');
  assert.equal(app.pathname, '/onboarding/review');
  assert.equal(app.profile, null);
  assert.equal(await readProfile(), null);
  assert.deepEqual(await readDraft(), before);
  assert.ok(!app.container.textContent.includes('You’re ready to begin'));
  await act(async () => app.current.retrySave());
  assert.equal(app.submissions.length, 1);
  assert.equal(app.profile, null);
});

test('가입 후 자동 로그인에 실패하면 이메일을 유지하고 로그인 화면으로 바로 이동한다', async t => {
  let signups = 0;
  const app = await mountDraft(t, {
    ...emptyDraft(), caregiverName: 'Parent', caregiverEmail: 'parent@example.com',
  }, { authenticated: false, signIn: pathname => {
    if (pathname.endsWith('/signup')) {
      signups += 1;
      return Response.json({ id: '1', email: 'parent@example.com', full_name: 'Parent' });
    }
    return offline();
  } });
  await enter(app, 'Password', 'not-persisted-password');
  await act(async () => { button(app, 'Continue').click(); button(app, 'Continue').click(); });
  await waitFor(() => app.pathname === '/login');
  assert.equal(signups, 1);
  assert.equal(Object.hasOwn(await readDraft(), 'password'), false);
  assert.equal(input(app, 'Email').value, 'parent@example.com');
  assert.equal(input(app, 'Password').value, '');
  await enter(app, 'Password', 'not-persisted-password');
  await click(button(app, 'Log in'));
  await waitFor(() => app.container.textContent.includes('Please check your network connection.'));
  assert.equal(app.pathname, '/login');
  assert.equal(signups, 1);
});

test('오프라인 회원가입 실패 시 가입 화면과 입력을 유지한다', async t => {
  const app = await mountDraft(t, {
    ...emptyDraft(), caregiverName: 'Parent', caregiverEmail: 'parent@example.com',
  }, { authenticated: false, signIn: offline });
  await enter(app, 'Password', 'not-persisted-password');
  await click(button(app, 'Continue'));
  await waitFor(() => app.container.textContent.includes('Please check your network connection.'));
  assert.equal(app.pathname, '/onboarding/account');
  assert.equal(input(app, 'Email').value, 'parent@example.com');
  assert.equal(input(app, 'Password').value, 'not-persisted-password');
  assert.equal(app.profile, null);
});
