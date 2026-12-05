// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 로그아웃·계정 전환 시 리뷰 초안 보존과 계정별 재개·제출 검증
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
const { useAfterMealDraft, useSaveAfterMealReview, afterMealKeys } = require('../../../src/data/queries/afterMealReviewQueries.ts');
const { clearSession } = require('../../../src/data/storage/authStorage.ts');
const { saveAfterMealDraft, readAfterMealDraft } = require('../../../src/data/storage/afterMealReviewStorage.ts');
const { completionFixture } = require('../../fixtures/after-meal-completion.cjs');
const { reviewResponse } = require('../../fixtures/server-meal.cjs');
const { toMealDetail } = require('../../../src/data/dto/mealDto.ts');
const { toLegacyMeal } = require('../../../src/data/dto/mealLegacyDto.ts');
const { reviewFromDraft } = require('../../../src/features/after-meal-review/rules.ts');

beforeEach(async () => { await clearSession(); values.clear(); });
for (const logout of [true, false]) {
  test(`${logout ? '오프라인 로그아웃 후' : '직접'} 계정을 전환해도 리뷰 초안은 소유 계정에서만 조회·제출한다`, async t => {
    server(t);
    const normalFetch = global.fetch;
    const writes = [];
    let offline = false;
    const { response, draft } = completionFixture();
    t.mock.method(global, 'fetch', async (url, init = {}) => {
      if (offline) throw new TypeError('offline');
      if (new URL(url).pathname === '/api/v1/meals/10/review' && init.method === 'PUT') {
        const bearer = new Headers(init.headers).get('Authorization');
        const id = bearer.endsWith('2') ? '2' : '1';
        writes.push(id);
        return Response.json({ ...reviewResponse(response, JSON.parse(init.body)), user_id: id });
      }
      return normalFetch(url, init);
    });
    const detail = toMealDetail(response);
    await saveAfterMealDraft(draft);
    await saveAfterMealDraft({ ...draft, childId: '2' });
    const app = await renderHook(t, () => {
      const profile = useProfile();
      return { auth: useAuth(), profile, account: useAccountSession(),
        draft: useAfterMealDraft(profile.profile?.id ?? '', '10'), saving: useSaveAfterMealReview() };
    }, { wrapper: child => React.createElement(AuthProvider, null,
      React.createElement(ProfileProvider, null, React.createElement(OnboardingProvider, null,
        React.createElement(QueryScopeBoundary), child))) });
    await waitFor(() => app.current.auth.status === 'ready');
    await signIn(app);
    await waitFor(() => app.current.draft.data?.childId === '1');
    if (logout) {
      offline = true;
      onlineManager.setOnline(false);
      t.after(() => onlineManager.setOnline(true));
      await act(async () => app.current.account.onLogOut());
      await act(async () => app.current.account.onConfirm());
      await waitFor(() => !app.current.auth.session && !app.current.account.busy);
      assert.equal(app.client.getQueryData(afterMealKeys.draft('1', '10')), undefined);
      assert.equal((await readAfterMealDraft('1', '10')).step, draft.step);
      assert.deepEqual(writes, []);
      offline = false;
      onlineManager.setOnline(true);
    }
    await signIn(app, 'second@example.com');
    await waitFor(() => app.current.draft.data?.childId === '2');
    assert.equal(app.client.getQueryData(afterMealKeys.draft('1', '10')), undefined);
    assert.deepEqual(writes, []);
    await act(async () => app.current.saving.mutateAsync({ review: reviewFromDraft(app.current.draft.data, toLegacyMeal({ ...detail, userId: app.current.draft.data.childId })), detail: { ...detail, userId: app.current.draft.data.childId } }));
    assert.equal((await readAfterMealDraft('2', '10')).step, 'complete');
    assert.equal((await readAfterMealDraft('1', '10')).step, draft.step);
    await signIn(app);
    await waitFor(() => app.current.draft.data?.childId === '1');
    assert.equal(app.client.getQueryData(afterMealKeys.draft('2', '10')), undefined);
    assert.deepEqual(writes, ['2']);
    await act(async () => app.current.saving.mutateAsync({ review: reviewFromDraft(app.current.draft.data, toLegacyMeal({ ...detail, userId: app.current.draft.data.childId })), detail: { ...detail, userId: app.current.draft.data.childId } }));
    assert.equal((await readAfterMealDraft('1', '10')).step, 'complete');
    assert.deepEqual(writes, ['2', '1']);
  });
}
