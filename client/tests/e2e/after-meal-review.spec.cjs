// AI-generated with GPT-6.2-Sol, 2026-12-03, reviewed by Jaemin Kim
// Changed: Verify an after-meal outcome persists after reopening the meal

const { expect, test } = require('@playwright/test');
const { api, prepareAccount, logIn } = require('./meal-setup.cjs');

test('saves a photo-free review and shows the outcome on a fresh detail read', async ({
  page,
  request,
}) => {
  const account = await prepareAccount(request);
  const foodName = 'E2E sliced pear';
  const seeded = await request.put(`${api}/meals`, {
    headers: account.headers,
    data: {
      meal_date: '2026-10-20',
      meal_type: 'LUNCH',
      setting: 'HOME',
      before_photo_uri: null,
      foods: [{ name: foodName, ingredients: [] }],
    },
  });
  expect(seeded.status()).toBe(200);
  const { id, foods: [{ id: foodId }] } = await seeded.json();
  const detailPath = `/meal/${encodeURIComponent(id)}`;
  const detailUrl = `${api}/meals/${encodeURIComponent(id)}`;

  await logIn(page, account);
  await page.goto(detailPath);
  await expect(page.getByText('Awaiting Review', { exact: true })).toBeVisible();
  const continueReview = page.getByRole('button', { name: 'Continue Review', exact: true });
  await continueReview.click();
  await page.getByRole('button', { name: /^Continue without photo/ }).click();

  const next = page.getByRole('button', { name: 'Continue', exact: true });
  await expect(next).toBeDisabled();
  await page.getByRole('radio', { name: 'Tasted', exact: true }).click();
  await expect(next).toBeEnabled();
  await next.click();

  const [saved] = await Promise.all([
    page.waitForResponse((response) =>
      response.url() === `${detailUrl}/review` && response.request().method() === 'PUT'),
    page.getByRole('button', { name: 'Skip', exact: true }).click(),
  ]);
  expect(saved.status()).toBe(200);
  const result = {
    id,
    after_photo_uri: null,
    foods: [{ id: foodId, name: foodName, outcome: 'TASTED', difficulty_reasons: [] }],
  };
  expect(await saved.json()).toMatchObject(result);
  await expect(page.getByText('This Meal Review saved', { exact: true })).toBeVisible();

  // Full navigation discards in-memory client state before reading the same meal.
  const [reopened] = await Promise.all([
    page.waitForResponse((response) =>
      response.url() === detailUrl && response.request().method() === 'GET'),
    page.goto(detailPath),
  ]);
  expect(reopened.status()).toBe(200);
  expect(await reopened.json()).toMatchObject(result);
  await expect(page.getByText('Reviewed', { exact: true })).toBeVisible();
  const foodResult = page.getByRole('button', { name: /Tasted/ }).filter({ hasText: foodName });
  await expect(foodResult).toBeVisible();
  await expect(continueReview).toHaveCount(0);
});
