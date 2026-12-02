// AI-generated with GPT-6.2-Sol, 2026-12-03, reviewed by Jaemin Kim
// Changed: 실제 API 로그인 성공·실패 브라우저 테스트

const { randomUUID } = require('node:crypto');
const { expect, test } = require('@playwright/test');

const api = 'http://127.0.0.1:8765';
const web = 'http://localhost:8081';

test('rejects a wrong password and opens onboarding after a successful login', async ({
  page,
  request,
}) => {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = 'E2e-Test-Password123!';
  // Create the test account through the real API; login itself runs through the UI.
  const signup = await request.post(`${api}/api/v1/auth/signup`, {
    data: { email, password, full_name: 'Browser Test' },
  });
  expect(signup.status()).toBe(201);

  await page.goto(`${web}/login`);
  await page.getByLabel('Email', { exact: true }).fill(email);
  const passwordInput = page.getByLabel('Password', { exact: true });
  const login = page.getByRole('button', { name: 'Log in', exact: true });

  async function submit(candidate) {
    await passwordInput.fill(candidate);
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url() === `${api}/api/v1/auth/login` &&
          response.request().method() === 'POST',
      ),
      login.click(),
    ]);
    return response;
  }

  expect((await submit('Wrong-Password123!')).status()).toBe(401);
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
  expect((await submit(password)).status()).toBe(200);
  await expect(page).toHaveURL(/\/onboarding\/consent(?:[?#].*)?$/);
});
