// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Cover recommendation batch recovery after HTTP error or browser timeout

const { expect, test } = require('@playwright/test');
const { api, prepareAccount, logIn } = require('./meal-setup.cjs');
const { webOrigin } = require('./origins.cjs');

test.use({ serviceWorkers: 'block' });

const suggestionsUrl = api + '/suggestions/batch';
const foodName = 'E2E reviewed pear';
const reviewFood = { name: foodName, outcome: 'TASTED' };
const isGeneration = request => request.url() === suggestionsUrl && request.method() === 'POST';

async function prepareReviewedMeal(request, headers) {
  const meal = await request.put(api + '/meals', {
    headers,
    data: {
      meal_date: '2026-10-20',
      meal_type: 'LUNCH',
      setting: 'HOME',
      foods: [{ name: foodName, ingredients: [] }],
    },
  });
  expect(meal.status()).toBe(200);
  const { id, foods: [{ id: foodId }] } = await meal.json();
  const review = await request.put(api + '/meals/' + id + '/review', {
    headers,
    data: {
      food_results: [{
        food_id: foodId,
        outcome: 'TASTED',
        difficulty_reasons: [],
        ingredient_outcomes: [],
      }],
    },
  });
  expect(review.status()).toBe(200);
  expect(await review.json()).toMatchObject({ id, foods: [reviewFood] });
  return id;
}

for (const failure of ['HTTP 502', 'browser timeout']) {
  test('retries recommendation generation after ' + failure + ' without losing a reviewed meal', async ({
    page, request,
  }) => {
    const account = await prepareAccount(request);
    const mealId = await prepareReviewedMeal(request, account.headers);
    const shouldTimeout = failure === 'browser timeout';

    if (shouldTimeout) {
      await page.addInitScript(() => {
        // Keep native cancellation; shorten only the first recommendation deadline.
        const nativeTimeout = AbortSignal.timeout.bind(AbortSignal);
        let shortened = false;
        AbortSignal.timeout = delay => {
          if (shortened || delay !== 70_000) return nativeTimeout(delay);
          shortened = true;
          return nativeTimeout(2_000);
        };
      });
    }

    let attempts = 0;
    let releasePendingRoute;
    const pendingRoute = new Promise(resolve => { releasePendingRoute = resolve; });
    const failFirstGeneration = async route => {
      if (!isGeneration(route.request()) || ++attempts !== 1) return route.continue();
      if (shouldTimeout) {
        // Do not answer until Chromium has canceled the first fetch.
        await pendingRoute;
        await route.abort().catch(() => {}); // Chromium may already have canceled the route.
        return;
      }
      await route.fulfill({
        status: 502,
        headers: { 'access-control-allow-origin': webOrigin },
        json: { error_code: 'GENERATION_FAILED', details: {} },
      });
    };
    await page.route(suggestionsUrl, failFirstGeneration);

    try {
      await logIn(page, account);
      const failed = shouldTimeout
        ? page.waitForEvent('requestfailed', { predicate: isGeneration })
        : page.waitForResponse(response => isGeneration(response.request()));
      await page.getByRole('button', { name: 'Get a suggestion', exact: true }).click();
      const failureResult = await failed;
      releasePendingRoute();
      if (shouldTimeout) expect(failureResult.failure()).not.toBeNull();
      else expect(failureResult.status()).toBe(502);

      const error = page.getByText('Couldn’t load the suggestion', { exact: true });
      await expect(error).toBeVisible();
      const retry = page.getByRole('button', { name: 'Retry', exact: true });
      await expect(retry).toBeEnabled();
      expect(attempts).toBe(1);

      const [generated] = await Promise.all([
        page.waitForResponse(response => isGeneration(response.request())),
        retry.click(),
      ]);
      expect(generated.status()).toBe(201);
      const cards = await generated.json();
      expect(cards).toHaveLength(3);
      expect(cards[0]).toMatchObject({ what_to_try: 'Rice porridge', status: 'PENDING' });
      await expect(page.getByText('Rice porridge', { exact: true })).toBeVisible();
      await expect(error).toHaveCount(0);
      expect(attempts).toBe(2);

      // A fresh navigation reads the saved review instead of reusing client state.
      const detailUrl = api + '/meals/' + mealId;
      const [detail] = await Promise.all([
        page.waitForResponse(response => response.url() === detailUrl && response.request().method() === 'GET'),
        page.goto('/meal/' + encodeURIComponent(mealId)),
      ]);
      expect(detail.status()).toBe(200);
      expect(await detail.json()).toMatchObject({ id: mealId, foods: [reviewFood] });
      await expect(page.getByText('Reviewed', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: /Tasted/ }).filter({ hasText: foodName })).toBeVisible();
    } finally {
      releasePendingRoute();
      await page.unroute(suggestionsUrl, failFirstGeneration);
    }
  });
}
