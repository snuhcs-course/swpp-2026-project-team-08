// AI-generated with GPT-6.2-Sol, 2026-12-03, reviewed by Jaemin Kim
// Changed: browser E2E for saving a meal and reopening it from history

const { expect, test } = require('@playwright/test');
const { api, prepareAccount, logIn } = require('./meal-setup.cjs');

test('saves a photo-free meal and opens it from history after reload', async ({
  page,
  request,
}) => {
  await logIn(page, await prepareAccount(request));

  await page.goto('/meal-checkin');
  await page.getByText('Lunch', { exact: true }).click();
  await page.getByRole('button', { name: 'Continue to photo' }).click();
  await page.getByRole('button', { name: /Skip photo/ }).click();
  const save = page.getByRole('button', { name: 'Save check-in', exact: true });
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: 'Add food item', exact: true }).click();
  const foodName = 'E2E apple slices';
  await page.getByPlaceholder('Enter food name').fill(foodName);
  await page.getByRole('button', { name: 'Save food', exact: true }).click();

  const [write] = await Promise.all([
    page.waitForResponse((response) =>
      response.url() === `${api}/meals` && response.request().method() === 'PUT'),
    save.click(),
  ]);
  expect(write.status()).toBe(200);
  const { id } = await write.json();
  expect(id).toBeTruthy();
  await expect(page.getByText('Check-in saved', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Back to Home', exact: true }).click();
  await page.getByRole('tab', { name: 'Meal Log', exact: true }).click();
  await expect(page.getByText('Meal History', { exact: true })).toBeVisible();

  // Reload to force a fresh read rather than relying on state from the save flow.
  const [list] = await Promise.all([
    page.waitForResponse((response) => response.url() === `${api}/meals` &&
      response.request().method() === 'GET'),
    page.reload(),
  ]);
  expect(list.status()).toBe(200);
  expect(await list.json()).toEqual(expect.arrayContaining([
    expect.objectContaining({
      id,
      saved_at: expect.stringMatching(/(Z|[+-]\d{2}:\d{2})$/),
      foods: [expect.objectContaining({ name: foodName })],
    }),
  ]));
  const mealCard = page.getByTestId('meal-history-list')
    .getByRole('button').filter({ hasText: foodName });
  await expect(mealCard.getByText('Awaiting Review', { exact: true })).toBeVisible();

  const detailPath = `/meal/${encodeURIComponent(id)}`;
  const [detail] = await Promise.all([
    page.waitForResponse((response) =>
      response.url() === `${api}/meals/${encodeURIComponent(id)}` &&
      response.request().method() === 'GET'),
    mealCard.click(),
  ]);
  expect(detail.status()).toBe(200);
  expect(await detail.json()).toMatchObject({ id, foods: [{ name: foodName }] });
  await expect(page).toHaveURL(new URL(detailPath, page.url()).href);
  await expect(page.getByText('Meal Details', { exact: true })).toBeVisible();
  const foodResult = page.getByRole('button', { name: /No record/ }).filter({ hasText: foodName });
  await expect(foodResult).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue Review', exact: true })).toBeVisible();
});
