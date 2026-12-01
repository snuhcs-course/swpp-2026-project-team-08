// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 로그아웃·계정 전환 시 기기 리뷰 보존과 계정별 수동 제출 검증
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
const { useDeviceReviews, useSaveAfterMealReview, afterMealKeys } = require('../../../src/data/queries/afterMealReviewQueries.ts');
const { clearSession } = require('../../../src/data/storage/authStorage.ts');
const { saveDeviceReview, readDeviceReviews } = require('../../../src/data/storage/afterMealReviewStorage.ts');
const { completionFixture } = require('../../fixtures/after-meal-completion.cjs');
const { reviewResponse } = require('../../fixtures/server-meal.cjs');
const { toMealDetail } = require('../../../src/data/dto/mealDto.ts');
const { toLegacyMeal } = require('../../../src/data/dto/mealLegacyDto.ts');
const { reviewFromDraft } = require('../../../src/features/after-meal-review/rules.ts');

beforeEach(async () => { await clearSession(); values.clear(); });
for (const logout of [true, false]) {
  test(`${logout ? '오프라인 로그아웃 후' : '직접'} 계정을 전환해도 기기 리뷰는 소유 계정에서만 조회·제출한다`, async t => {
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
    const review = reviewFromDraft(draft, toLegacyMeal(detail));
    await saveDeviceReview({ review, detail });
    await saveDeviceReview({ review: { ...review, childId: '2' }, detail: { ...detail, userId: '2' } });
    const app = await renderHook(t, () => {
      const profile = useProfile();
      return { auth: useAuth(), profile, account: useAccountSession(),
        reviews: useDeviceReviews(profile.profile?.id ?? ''), saving: useSaveAfterMealReview() };
    }, { wrapper: child => React.createElement(AuthProvider, null,
      React.createElement(ProfileProvider, null, React.createElement(OnboardingProvider, null,
        React.createElement(QueryScopeBoundary), child))) });
    await waitFor(() => app.current.auth.status === 'ready');
    await signIn(app);
    await waitFor(() => app.current.reviews.data?.[0]?.review.childId === '1');
    if (logout) {
      offline = true;
      onlineManager.setOnline(false);
      t.after(() => onlineManager.setOnline(true));
      await act(async () => app.current.account.onLogOut());
      await act(async () => app.current.account.onConfirm());
      await waitFor(() => !app.current.auth.session && !app.current.account.busy);
      assert.equal(app.client.getQueryData(afterMealKeys.device('1')), undefined);
      assert.equal((await readDeviceReviews('1')).length, 1);
      assert.deepEqual(writes, []);
      offline = false;
      onlineManager.setOnline(true);
    }
    await signIn(app, 'second@example.com');
    await waitFor(() => app.current.reviews.data?.[0]?.review.childId === '2');
    assert.equal(app.client.getQueryData(afterMealKeys.device('1')), undefined);
    assert.deepEqual(writes, []);
    await act(async () => app.current.saving.mutateAsync(app.current.reviews.data[0]));
    assert.deepEqual(await readDeviceReviews('2'), []);
    assert.equal((await readDeviceReviews('1')).length, 1);
    await signIn(app);
    await waitFor(() => app.current.reviews.data?.[0]?.review.childId === '1');
    assert.equal(app.client.getQueryData(afterMealKeys.device('2')), undefined);
    assert.deepEqual(writes, ['2']);
    await act(async () => app.current.saving.mutateAsync(app.current.reviews.data[0]));
    assert.deepEqual(await readDeviceReviews('1'), []);
    assert.deepEqual(writes, ['2', '1']);
  });
}
