// AI-generated with GPT-6.2-Sol, 2026-12-03; human review pending
// Changed: browser E2E for saving a meal and reopening it from history

const { randomUUID } = require('node:crypto');
const { expect, test } = require('@playwright/test');

const { apiOrigin } = require('./origins.cjs');

const api = `${apiOrigin}/api/v1`;

async function prepareAccount(request) {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = 'E2e-Test-Password123!';
  const signup = await request.post(`${api}/auth/signup`, {
    data: { email, password, full_name: 'Meal Browser Test' },
  });
  expect(signup.status()).toBe(201);
  const login = await request.post(`${api}/auth/login`, { data: { email, password } });
  expect(login.status()).toBe(200);
  const { access_token } = await login.json();
  const headers = { Authorization: `Bearer ${access_token}` };

  // Set up a completed profile via the real API so the UI can start at meal check-in.
  const onboarding = await request.put(`${api}/onboarding`, {
    headers,
    data: {
      profile: {
        child_name: 'Test Child',
        age_group: 'AGE_4_5',
        restrictions: ['ALLERGY.NONE'],
        dietary_pattern: null,
      },
      consents: [
        { kind: 'ACCOUNT_PRIVACY', granted: true },
        { kind: 'PHOTO_ANALYSIS', granted: true },
        { kind: 'AI_TRAINING', granted: false },
      ],
    },
  });
  expect(onboarding.status()).toBe(200);
  return { email, password };
}

test('saves a photo-free meal and opens it from history after reload', async ({
  page,
  request,
}) => {
  const { email, password } = await prepareAccount(request);
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/home(?:[?#].*)?$/);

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
