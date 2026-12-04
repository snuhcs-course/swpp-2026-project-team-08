// AI-generated with GPT-6.2-Sol, 2026-12-03, reviewed by Jaemin Kim
// Changed: browser E2E for saving a meal and reopening it from history
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Verify the reloaded meal history and details through the browser

const { expect, test } = require('@playwright/test');
const { prepareAccount, logIn } = require('./meal-setup.cjs');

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

  await save.click();
  await expect(page.getByText('Check-in saved', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Back to Home', exact: true }).click();
  await page.getByRole('tab', { name: 'Meal Log', exact: true }).click();
  await expect(page.getByText('Meal History', { exact: true })).toBeVisible();

  // Reload so the browser has to show the meal again without its in-memory state.
  await page.reload();
  const mealCard = page.getByTestId('meal-history-list')
    .getByRole('button').filter({ hasText: foodName });
  await expect(mealCard.getByText('Awaiting Review', { exact: true })).toBeVisible();

  await mealCard.click();
  await expect(page).toHaveURL(/\/meal\/[^/?#]+(?:[?#].*)?$/);
  await expect(page.getByText('Meal Details', { exact: true })).toBeVisible();
  const foodResult = page.getByRole('button', { name: /No record/ }).filter({ hasText: foodName });
  await expect(foodResult).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue Review', exact: true })).toBeVisible();
});
