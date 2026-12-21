import { expect, test } from "@playwright/test";

/**
 * Reviewer path from a shared link: /en opens the login in English, one click
 * creates a private guest account and lands signed in.
 */
test.describe("one-click guest demo (English link)", () => {
  test("student guest lands on the home page with sample progress", async ({ page }) => {
    await page.goto("/en");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
    await page.getByRole("button", { name: "Explore as student" }).click();
    await page.waitForURL("**/inicio");
    await expect(page.getByText("Demo account: your data is deleted after 24 hours.").first()).toBeVisible();
  });

  test("admin guest lands on the dashboard", async ({ page }) => {
    await page.goto("/en/login");
    await page.getByRole("button", { name: "Explore as admin" }).click();
    await page.waitForURL("**/admin");
    await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  });

  test("Portuguese stays available", async ({ page }) => {
    await page.goto("/pt/login");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page.getByRole("button", { name: "Explorar como aluno" })).toBeVisible();
  });
});
