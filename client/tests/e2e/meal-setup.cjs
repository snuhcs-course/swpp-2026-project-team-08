// AI-generated with GPT-6.2-Sol, 2026-12-03, reviewed by Jaemin Kim
// Changed: Share E2E account setup and UI login across meal tests

const { randomUUID } = require('node:crypto');
const { expect } = require('@playwright/test');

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
  return { email, password, headers };
}

async function logIn(page, { email, password }) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/home(?:[?#].*)?$/);
}

module.exports = { api, prepareAccount, logIn };
