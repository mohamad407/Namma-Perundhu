import { expect, test } from '@playwright/test';

// These need no Firebase project and no data. Everything behind sign-in is verified against real data
// (see TESTING.md, "Manual verification checklist"). Here we check the gate and the language/text tools.

const SIGN_IN_TA = /கூகுள் மூலம் உள்நுழைக/;

test('before sign-in, the app shows the sign-in gate in Tamil and nothing else', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
  await expect(page.getByRole('button', { name: SIGN_IN_TA })).toBeVisible();
  await expect(page.getByRole('button', { name: /பேருந்துகளைத் தேடு/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /நிர்வாகம்/ })).toHaveCount(0);
});

test('the sign-in button is at least 48px tall', async ({ page }) => {
  await page.goto('/');
  const box = await page.getByRole('button', { name: SIGN_IN_TA }).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
});

test('without a Firebase project, the gate says the app is not connected and disables sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/இந்தச் செயலி இன்னும் அதன் தரவு சேவையுடன்/)).toBeVisible();
  await expect(page.getByRole('button', { name: SIGN_IN_TA })).toBeDisabled();
});

test('English switches the sign-in gate (lazy-loaded translations)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: /Sign in with Google/ })).toBeVisible();
});

test('Hindi switches the sign-in gate (lazy-loaded translations)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'हिन्दी' }).click();
  await expect(page.getByRole('button', { name: /Google से साइन इन करें/ })).toBeVisible();
});

test('the language choice survives a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: /Sign in with Google/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Sign in with Google/ })).toBeVisible();
});

test('the larger text option raises the root font size', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /பெரிய எழுத்து/ }).click();
  await expect(page.locator('html')).toHaveClass(/text-large/);
});

test('no sample route or invented bus is shown', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('SAMPLE')).toHaveCount(0);
  await expect(page.getByText('சோதனை வழித்தடம்')).toHaveCount(0);
});
