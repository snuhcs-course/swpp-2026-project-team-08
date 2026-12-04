// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 공통 재시도 정책으로 체크인 진입 안내 제외와 수동 재시도 단일 안내 검증
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { act, renderHook, waitFor } = require('../../helpers/react-harness.cjs');
const { values } = require('../../helpers/native-boundaries.cjs').nativeBoundaries(name => {
  if (name === 'react-native') return {
    ActivityIndicator: 'activity-indicator', Text: 'text',
    BackHandler: { addEventListener: () => ({ remove() {} }) },
  };
  if (name === 'react-native-safe-area-context') return { SafeAreaView: 'safe-area' };
  if (name === 'expo-router') return { router: { replace() {}, canGoBack: () => false } };
  if (name.endsWith('/mealPhotoPicker')) return { pickMealPhoto: async () => null, PhotoError: class extends Error {} };
  if (name.endsWith('/ProfileProvider')) return { useProfile: () => ({ profile: { id: '1', childName: 'Test' } }) };
  if (name.endsWith('/AppButton')) return { AppButton: 'app-button' };
  if (name === './MealCheckinView') return { MealCheckinView: 'meal-checkin-view' };
  if (name === './MealDraftResumeView') return { MealDraftResumeView: 'meal-draft-resume-view' };
});
const { MealCheckinScreen } = require('../../../src/features/meal-checkin/screens/MealCheckinScreen.tsx');
const { checkinReferenceKeys } = require('../../../src/data/queries/checkinReferenceQueries.ts');
const { subscribeRequestFailures } = require('../../../src/util/requestFailureNotice.ts');
const { createAppQueryClient } = require('../../../src/data/queries/createAppQueryClient.ts');
beforeEach(() => values.clear());

for (const tryingSuggestionId of [undefined, '31']) {
  for (const failure of ['connection', 'request']) {
    for (const failedPath of [null, '/api/v1/meals', '/api/v1/suggestions']) {
      test(`${tryingSuggestionId ? 'Record a Try' : 'Log a meal'}: ${failure} (${failedPath ?? '두 조회'}) 자동 안내 없이 재시도 실패만 한 번 알린다`, async t => {
        const notices = [];
        t.after(subscribeRequestFailures(kind => notices.push(kind)));
        let failing = true;
        t.mock.method(global, 'fetch', async url => {
          const path = new URL(url).pathname;
          assert.ok(['/api/v1/meals', '/api/v1/suggestions'].includes(path));
          if (!failing || (failedPath && path !== failedPath)) return Response.json([]);
          if (failure === 'connection') throw new TypeError('offline');
          return Response.json({}, { status: 503 });
        });
        const client = createAppQueryClient({
          queries: { retryDelay: 0, gcTime: Infinity, staleTime: Infinity },
        });
        const app = await renderHook(t, () => MealCheckinScreen({
          childId: '1', language: 'en', afterMealIntent: false, tryingSuggestionId,
        }), { client });
        const keys = [checkinReferenceKeys.savedSuggestions('1'), checkinReferenceKeys.meals('1')];
        await waitFor(() => !!app.current.props.onRetrySuggestions
          && keys.every(key => ['success', 'error'].includes(client.getQueryState(key)?.status)
            && client.getQueryState(key)?.fetchStatus === 'idle'));
        assert.deepEqual(notices, []);
        for (const key of keys) {
          const state = client.getQueryState(key);
          assert.equal(state.fetchFailureCount, state.status === 'error' ? 1 : 0,
            '안내를 생략하는 연결·서버 오류도 자동 재시도하지 않는다');
        }
        await act(async () => app.current.props.onUpdate({ setting: 'school' }));
        await act(async () => { await client.invalidateQueries(); });
        assert.deepEqual(notices, []);
        await act(async () => { await app.current.props.onRetrySuggestions(); });
        assert.deepEqual(notices, [failure]);
        assert.equal(app.current.props.draft.setting, 'school');
        failing = false;
        await act(async () => { await app.current.props.onRetrySuggestions(); });
        await waitFor(() => !app.current.props.suggestionsError);
        assert.deepEqual(notices, [failure]);
        assert.equal(app.current.props.suggestionsError, false);
        assert.equal(app.current.props.draft.setting, 'school');
      });
    }
  }
}
