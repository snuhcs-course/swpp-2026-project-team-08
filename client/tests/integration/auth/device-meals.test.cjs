// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 로그아웃·계정 전환 시 미전송 체크인 보존과 계정별 조회·제출 검증
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { server, signIn, values } = require('../../helpers/account-session.cjs');
const { React, act, renderHook, waitFor } = require('../../helpers/react-harness.cjs');
const { mockModules } = require('../../helpers/mock-modules.cjs');
mockModules(name => name === 'expo-router' ? { router: { replace() {} } } : undefined);
const { onlineManager } = require('@tanstack/react-query');
const { AuthProvider, useAuth } = require('../../../src/providers/AuthProvider.tsx');
const { ProfileProvider, useProfile } = require('../../../src/providers/ProfileProvider.tsx');
const { QueryScopeBoundary } = require('../../../src/providers/QueryScopeBoundary.tsx');
const { OnboardingProvider } = require('../../../src/features/onboarding/OnboardingProvider.tsx');
const { useAccountSession } = require('../../../src/features/my-page/hooks/useAccountSession.ts');
const { useMeals, useSaveMeal } = require('../../../src/data/queries/mealQueries.ts');
const { clearSession } = require('../../../src/data/storage/authStorage.ts');
const { saveDeviceMeal, readMeals } = require('../../../src/data/storage/mealStorage.ts');
const { completionDraft, completionResponse } = require('../../fixtures/meal-completion.cjs');
const { mealFromDraft } = require('../../../src/features/meal-checkin/rules.ts');

beforeEach(async () => { await clearSession(); values.clear(); });

for (const logout of [true, false]) {
  test(`${logout ? '오프라인 로그아웃 후 로그인' : '다른 계정으로 직접 로그인'}해도 기기 체크인은 원래 계정에서만 조회·제출한다`, async t => {
    server(t);
    const normalFetch = global.fetch;
    const writes = [];
    let offline = false;
    t.mock.method(global, 'fetch', async (url, init = {}) => {
      if (offline) throw new TypeError('offline');
      if (new URL(url).pathname === '/api/v1/meals' && init.method === 'PUT') {
        const bearer = new Headers(init.headers).get('Authorization');
        const id = bearer.endsWith('2') ? '2' : '1';
        writes.push(id);
        return Response.json({ ...completionResponse(), user_id: id });
      }
      return normalFetch(url, init);
    });
    const first = mealFromDraft(completionDraft());
    const second = { ...first, childId: '2' };
    await saveDeviceMeal(first);
    await saveDeviceMeal(second);
    const app = await renderHook(t, () => {
      const profile = useProfile();
      return { auth: useAuth(), profile, account: useAccountSession(),
        meals: useMeals(profile.profile?.id ?? ''), saving: useSaveMeal() };
    }, { wrapper: child => React.createElement(AuthProvider, null,
      React.createElement(ProfileProvider, null, React.createElement(OnboardingProvider, null,
        React.createElement(QueryScopeBoundary), child))) });
    await waitFor(() => app.current.auth.status === 'ready');
    await signIn(app);
    await waitFor(() => app.current.profile.profile?.id === '1' && app.current.meals.data?.length === 1);
    assert.equal(app.current.meals.data[0].childId, '1');
    if (logout) {
      offline = true;
      onlineManager.setOnline(false);
      t.after(() => onlineManager.setOnline(true));
      await act(async () => app.current.account.onLogOut());
      await act(async () => app.current.account.onConfirm());
      await waitFor(() => app.current.auth.session === null && !app.current.account.busy);
      assert.equal(app.client.getQueryData(['meals', '1']), undefined);
      assert.equal((await readMeals('1'))[0].pendingUpload, true);
      assert.deepEqual(writes, []);
      offline = false;
      onlineManager.setOnline(true);
    }
    await signIn(app, 'second@example.com');
    await waitFor(() => app.current.profile.profile?.id === '2' && app.current.meals.data?.[0]?.childId === '2');
    assert.equal(app.client.getQueryData(['meals', '1']), undefined);
    assert.deepEqual(writes, []);
    await act(async () => { await app.current.saving.mutateAsync(app.current.meals.data[0]); });
    await waitFor(async () => (await readMeals('2')).every(meal => !meal.pendingUpload));
    assert.deepEqual(writes, ['2']);
    assert.equal((await readMeals('1'))[0].pendingUpload, true);
    await signIn(app);
    await waitFor(() => app.current.profile.profile?.id === '1' && app.current.meals.data?.[0]?.pendingUpload);
    assert.equal(app.client.getQueryData(['meals', '2']), undefined);
    assert.deepEqual(writes, ['2']);
    await act(async () => { await app.current.saving.mutateAsync(app.current.meals.data[0]); });
    await waitFor(async () => (await readMeals('1')).every(meal => !meal.pendingUpload));
    assert.deepEqual(writes, ['2', '1']);
  });
}
