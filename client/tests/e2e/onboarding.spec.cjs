// AI-generated with GPT-6.2-Sol, 2026-12-03, reviewed by Jaemin Kim
// Changed: Browser E2E for onboarding persistence across browser sessions

const { randomUUID } = require('node:crypto');
const { expect, test } = require('@playwright/test');

const { apiOrigin } = require('./origins.cjs');

const api = `${apiOrigin}/api/v1`;

async function signIn(page, email, password) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

function waitForOnboarding(page, method) {
  return page.waitForResponse((response) =>
    response.url() === `${api}/onboarding` && response.request().method() === method);
}

test('completes onboarding and opens home on a fresh login', async ({
  page,
  browser,
  request,
}) => {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = 'E2e-Test-Password123!';
  const childName = 'E2E Onboarding Child';
  const signup = await request.post(`${api}/auth/signup`, {
    data: { email, password, full_name: 'Onboarding Browser Test' },
  });
  expect(signup.status()).toBe(201);

  await signIn(page, email, password);
  await expect(page).toHaveURL(/\/onboarding\/consent(?:[?#].*)?$/);
  const next = page.getByRole('button', { name: 'Continue', exact: true });
  const optional = page.getByRole('checkbox', { name: /AI training and model research/ });
  await expect(next).toBeDisabled();
  await page.getByRole('checkbox', { name: /Account and core privacy/ }).click();
  await expect(next).toBeDisabled();
  await page.getByRole('checkbox', { name: /Meal records and personalization/ }).click();
  await expect(optional).not.toBeChecked();
  await next.click();

  await expect(page).toHaveURL(/\/onboarding\/child(?:[?#].*)?$/);
  await page.getByLabel('Nickname', { exact: true }).fill(childName);
  await expect(next).toBeDisabled();
  await page.getByRole('button', { name: /^Age range/ }).click();
  await page.getByRole('button', { name: '4-5 years', exact: true }).click();
  await next.click();

  await expect(page).toHaveURL(/\/onboarding\/allergies(?:[?#].*)?$/);
  await page.getByRole('checkbox', { name: /No known food allergies/ }).click();
  await next.click();

  await expect(page).toHaveURL(/\/onboarding\/family(?:[?#].*)?$/);
  await page.getByRole('radio', { name: /^No specific dietary pattern/ }).click();
  await next.click();

  await expect(page).toHaveURL(/\/onboarding\/sensory(?:[?#].*)?$/);
  await next.click();

  await expect(page).toHaveURL(/\/onboarding\/refused-foods(?:[?#].*)?$/);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();

  await expect(page).toHaveURL(/\/onboarding\/review(?:[?#].*)?$/);
  await expect(page.getByText(`Review ${childName}’s profile`, { exact: true })).toBeVisible();
  const [saved] = await Promise.all([
    waitForOnboarding(page, 'PUT'),
    page.getByRole('button', { name: 'Looks good', exact: true }).click(),
  ]);
  expect(saved.status()).toBe(200);

  const persistedProfile = {
    profile: {
      child_name: childName,
      age_group: 'AGE_4_5',
      restrictions: ['ALLERGY.NONE'],
      dietary_pattern: 'NO_SPECIFIC_PATTERN',
    },
    consents: expect.arrayContaining([
      expect.objectContaining({ kind: 'ACCOUNT_PRIVACY', granted: true }),
      expect.objectContaining({ kind: 'PHOTO_ANALYSIS', granted: true }),
      expect.objectContaining({ kind: 'AI_TRAINING', granted: false }),
    ]),
  };
  expect(await saved.json()).toMatchObject(persistedProfile);
  await page.getByRole('button', { name: 'Go to home', exact: true }).click();
  await expect(page).toHaveURL(/\/home(?:[?#].*)?$/);

  // A new context cannot use the previous browser's auth, draft, or cached profile.
  const context = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const freshPage = await context.newPage();
    const [loaded] = await Promise.all([
      waitForOnboarding(freshPage, 'GET'),
      signIn(freshPage, email, password),
    ]);
    expect(loaded.status()).toBe(200);
    expect(await loaded.json()).toMatchObject(persistedProfile);
    await expect(freshPage).toHaveURL(/\/home(?:[?#].*)?$/);
    await expect(freshPage.getByRole('tab', { name: 'Meal Log', exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
