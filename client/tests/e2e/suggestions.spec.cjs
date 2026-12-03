// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Verify batch generation and a linked meal with prefilled food

const { expect, test } = require('@playwright/test');
const { api, prepareAccount, logIn } = require('./meal-setup.cjs');

test('generates a suggestion, saves it with Use now, and records a linked meal', async ({
  page,
  request,
}) => {
  const account = await prepareAccount(request);
  await logIn(page, account);

  const suggestionsUrl = `${api}/suggestions`;
  const [generation] = await Promise.all([
    page.waitForResponse((response) =>
      response.url() === `${suggestionsUrl}/batch` && response.request().method() === 'POST'),
    page.getByRole('button', { name: 'Get a suggestion', exact: true }).click(),
  ]);
  expect(generation.status()).toBe(201);
  const cards = await generation.json();
  expect(cards).toHaveLength(3);
  expect(new Set(cards.map(card => card.id)).size).toBe(3);
  const [suggestion] = cards;
  const foodName = 'Rice porridge';
  expect(suggestion).toMatchObject({ status: 'PENDING', what_to_try: foodName, ingredients: ['Rice'] });
  await expect(page.getByText(foodName, { exact: true })).toBeVisible();

  const [decision] = await Promise.all([
    page.waitForResponse((response) =>
      response.url() === `${suggestionsUrl}/${suggestion.id}/decision` &&
      response.request().method() === 'PUT'),
    page.getByRole('button', { name: 'Use now', exact: true }).click(),
  ]);
  expect(decision.status()).toBe(200);
  expect(await decision.json()).toMatchObject({ id: suggestion.id, status: 'SAVED' });
  await expect(page).toHaveURL(/\/meal-checkin\?/);
  expect(new URL(page.url()).searchParams.get('tryingSuggestionId')).toBe(suggestion.id);
  // React Native Web renders the check mark without aria-checked on this Pressable.
  await expect(page.getByRole('checkbox', { name: /^☑ Trying this suggestion$/u })).toBeVisible();

  const saved = await request.get(suggestionsUrl, { headers: account.headers });
  expect(saved.status()).toBe(200);
  expect(await saved.json()).toMatchObject([{ id: suggestion.id, status: 'SAVED' }]);

  await page.getByText('Lunch', { exact: true }).click();
  await page.getByRole('button', { name: 'Continue to photo' }).click();
  await page.getByRole('button', { name: /Skip photo/ }).click();
  await expect(page.getByRole('button', { name: foodName, exact: true })).toBeVisible();

  const [written] = await Promise.all([
    page.waitForResponse((response) =>
      response.url() === `${api}/meals` && response.request().method() === 'PUT'),
    page.getByRole('button', { name: 'Save check-in', exact: true }).click(),
  ]);
  expect(written.status()).toBe(200);
  const meal = await written.json();
  await expect(page.getByText('Check-in saved', { exact: true })).toBeVisible();

  const reread = await request.get(`${api}/meals/${meal.id}`, { headers: account.headers });
  expect(reread.status()).toBe(200);
  expect(await reread.json()).toMatchObject({
    id: meal.id,
    foods: [{
      name: foodName,
      ingredients: [{ name: 'Rice' }],
      recommendation_tries: [{ food_recommendation_id: suggestion.id }],
    }],
  });
  const tried = await request.get(suggestionsUrl, { headers: account.headers });
  expect(tried.status()).toBe(200);
  expect(await tried.json()).toMatchObject([{ id: suggestion.id, status: 'TRIED' }]);
});
