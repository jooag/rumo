import { expect, test } from "@playwright/test";

test("login page renders", async ({ page }) => {
  const res = await page.goto("/login");
  expect(res?.status()).toBe(200);
  await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible();
});
