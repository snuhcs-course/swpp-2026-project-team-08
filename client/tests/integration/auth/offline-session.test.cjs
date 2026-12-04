// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 계정 복원·불일치 초기화·가입 복구와 자동·수동 조회 안내 검증

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { React, act, renderHook, waitFor, deferred } = require('../../helpers/react-harness.cjs');
const { values, storage } = require('../../helpers/native-boundaries.cjs').nativeBoundaries();
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { AuthProvider, useAuth } = require('../../../src/providers/AuthProvider.tsx');
const { ProfileProvider, useProfile } = require('../../../src/providers/ProfileProvider.tsx');
const { clearSession, saveSession, readSession } = require('../../../src/data/storage/authStorage.ts');
const { saveProfile, readProfile, readCachedOnboarding, saveIncompleteOnboarding } = require('../../../src/data/storage/profileStorage.ts');
const { fromOnboardingResponse } = require('../../../src/data/api/onboardingApi.ts');
const { profileResponse } = require('../../fixtures/account-profile.cjs');

const user = { id: '1', email: 'parent@example.com', fullName: 'Parent' };
const session = { accessToken: 'access', refreshToken: 'refresh', user };
const profile = fromOnboardingResponse(profileResponse(), user);
const offline = () => { throw new TypeError('Network request failed'); };

beforeEach(async () => { await clearSession(); values.clear(); });
async function mount(t) {
  const app = await renderHook(t, () => ({ auth: useAuth(), profile: useProfile() }), {
    wrapper: child => React.createElement(AuthProvider, null, React.createElement(ProfileProvider, null, child)),
  });
  await waitFor(() => app.current.auth.status === 'ready' && app.current.profile.status !== 'loading');
  return app;
}

test('자동 프로필 복원은 실패 Alert 없이 완료하고 명시적인 재시도는 안내한다', async t => {
  const notices = [];
  t.after(subscribeRequestFailures(kind => notices.push(kind)));
  await saveSession(session);
  await saveProfile(profile);
  t.mock.method(global, 'fetch', offline);
  const app = await mount(t);
  assert.equal(app.current.profile.status, 'ready');
  assert.deepEqual(app.current.profile.profile, profile);
  assert.equal(app.current.auth.session.user.id, '1');
  assert.deepEqual(notices, []);
  await act(async () => app.current.profile.retryLoad());
  assert.deepEqual(notices, ['connection']);
});

for (const [label, cached] of [
  ['프로필 없음', null],
  ['필수 동의 미완료', { ...profile, consent: { ...profile.consent, photoAnalysis: false } }],
  ['잘못된 동의 형식', { ...profile, consent: { accountPrivacy: 'true', photoAnalysis: 'true' } }],
  ['손상된 프로필', { id: '1' }],
]) {
  test(`${label} 상태에서는 오프라인 홈 진입을 허용하지 않는다`, async t => {
    await saveSession(session);
    if (cached) values.set('nurturebites.profile.v1', JSON.stringify(cached));
    t.mock.method(global, 'fetch', offline);
    const app = await mount(t);
    assert.equal(app.current.profile.status, 'ready');
    assert.equal(app.current.profile.connectionFailed, false);
    assert.equal(app.current.profile.profile, null);
    assert.equal(app.current.auth.session.user.id, '1');
  });
}

test('같은 계정의 미완료 상태는 복원하지만 다른 계정의 미완료 상태는 사용하지 않는다', async t => {
  await saveSession(session);
  await saveIncompleteOnboarding('1');
  assert.deepEqual(await readCachedOnboarding('1'), { profile: null });
  assert.equal(await readCachedOnboarding('2'), 'account-mismatch');
  t.mock.method(global, 'fetch', offline);
  const app = await mount(t);
  assert.equal(app.current.profile.status, 'ready');
  assert.equal(app.current.profile.profile, null);
});

for (const online of [true, false]) {
  test(`${online ? '온라인' : '오프라인'} 시작 시 프로필 계정이 다르면 로그인 정보와 프로필을 삭제한다`, async t => {
    await saveSession(session);
    await saveProfile({ ...profile, id: '2' });
    const fetch = t.mock.method(global, 'fetch', online
      ? async () => Response.json(profileResponse()) : offline);
    const app = await mount(t);
    assert.equal(app.current.auth.session, null);
    assert.equal(app.current.auth.loginRequired, true);
    assert.equal(await readSession(), null);
    assert.equal(await readProfile(), null);
    assert.equal(fetch.mock.callCount(), 0);
  });
}

test('서버가 미완료 상태를 반환하면 이전 완료 프로필을 덮어쓴다', async t => {
  await saveSession(session);
  await saveProfile(profile);
  t.mock.method(global, 'fetch', async () => Response.json({ profile: null, consents: [] }));
  const app = await mount(t);
  await waitFor(async () => (await readProfile()) === null);
  assert.deepEqual(await readCachedOnboarding('1'), { profile: null });
  t.mock.method(global, 'fetch', offline);
  await act(async () => app.current.profile.retryLoad());
  assert.equal(app.current.profile.status, 'ready');
  assert.equal(app.current.profile.profile, null);
});

for (const completed of [true, false]) {
  test(`기기 저장이 실패해도 재조회 연결 실패 시 서버에서 받은 ${completed ? '최신 프로필을' : '미완료 상태를'} 유지한다`, async t => {
    await saveSession(session);
    await saveProfile(profile);
    const write = storage.setItem.bind(storage);
    t.mock.method(storage, 'setItem', async (key, value) => {
      if (key === 'nurturebites.profile.v1') throw new Error('Storage unavailable');
      return write(key, value);
    });
    const response = completed ? profileResponse() : { profile: null, consents: [] };
    if (completed) response.profile.child_name = '최신 이름';
    t.mock.method(global, 'fetch', async () => Response.json(response));
    const app = await mount(t);
    const expected = fromOnboardingResponse(response, user);
    assert.deepEqual(app.current.profile.profile, expected);
    assert.deepEqual(await readProfile(), profile);

    t.mock.method(global, 'fetch', offline);
    await act(async () => app.current.profile.retryLoad());
    assert.equal(app.current.profile.status, 'ready');
    assert.deepEqual(app.current.profile.profile, expected);
    assert.equal(app.current.profile.connectionFailed, false);
  });
}

test('HTTP 오류는 완료 프로필이 저장되어 있어도 오프라인 복원으로 우회하지 않는다', async t => {
  await saveSession(session);
  await saveProfile(profile);
  t.mock.method(global, 'fetch', async () => Response.json({}, { status: 503 }));
  const app = await mount(t);
  assert.equal(app.current.profile.status, 'error');
  assert.equal(app.current.profile.connectionFailed, false);
  assert.equal(app.current.profile.profile, null);
});

test('인증 갱신까지 거부되면 저장된 완료 프로필을 사용하지 않고 로그아웃한다', async t => {
  await saveSession(session);
  await saveProfile(profile);
  t.mock.method(global, 'fetch', async () => Response.json({}, { status: 401 }));
  const app = await mount(t);
  await waitFor(() => app.current.auth.session === null);
  assert.equal(app.current.profile.profile, null);
});

test('다른 계정으로 바뀐 뒤 도착한 인증 오류는 새 계정을 로그아웃시키지 않는다', async t => {
  await saveSession(session);
  const pending = deferred();
  t.mock.method(global, 'fetch', async url => url.endsWith('/refresh')
    ? Response.json({}, { status: 401 }) : pending.promise);
  const app = await renderHook(t, () => ({ auth: useAuth(), profile: useProfile() }), {
    wrapper: child => React.createElement(AuthProvider, null, React.createElement(ProfileProvider, null, child)),
  });
  await waitFor(() => app.current.auth.session !== null);
  t.mock.method(global, 'fetch', async () => Response.json(profileResponse('2')));
  await act(async () => app.current.auth.replaceUser({ ...user, id: '2' }));
  await waitFor(() => app.current.profile.profile?.id === '2');
  t.mock.method(global, 'fetch', async () => Response.json({}, { status: 401 }));
  await act(async () => pending.resolve(Response.json({}, { status: 401 })));
  assert.equal(app.current.auth.session.user.id, '2');
  assert.equal(app.current.profile.profile.id, '2');
});

test('회원가입 후 자동 로그인만 실패하면 가입 성공을 구분하고 비밀번호는 저장하지 않는다', async t => {
  t.mock.method(global, 'fetch', async url => {
    if (url.endsWith('/signup')) return Response.json({ id: '1', email: user.email, full_name: user.fullName });
    return offline();
  });
  const app = await mount(t);
  await act(async () => {
    assert.deepEqual(await app.current.auth.signUp({ email: user.email, fullName: user.fullName, password: 'not-persisted-password' }),
      { ok: false, error: 'network', accountCreated: true });
  });
  assert.equal(app.current.auth.session, null);
  assert.deepEqual(await readCachedOnboarding('1'), { profile: null });
  assert.ok([...values.values()].every(value => !value.includes('not-persisted-password')));
});

test('회원가입 요청 자체가 실패하면 가입 성공으로 표시하지 않는다', async t => {
  t.mock.method(global, 'fetch', offline);
  const app = await mount(t);
  await act(async () => {
    assert.deepEqual(await app.current.auth.signUp({ email: user.email, fullName: user.fullName, password: 'not-persisted-password' }),
      { ok: false, error: 'network' });
  });
  assert.equal(await readCachedOnboarding('1'), null);
});
