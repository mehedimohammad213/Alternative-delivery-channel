import { expect, test } from "@playwright/test";
import { adcEnv } from "../../src/core/env";
import { skipUnlessUiReady } from "../../src/core/ready";
import { signIn } from "../../src/projects/adc/ui/app";

test.describe("ADC frontend login", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    await skipUnlessUiReady(request, testInfo);
  });

  test("login page shows User ID and Password @smoke", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("User ID")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  });

  test("Maker can sign in @smoke", async ({ page }) => {
    await signIn(page, adcEnv.makerUsername, adcEnv.makerPassword);
    await expect(page).not.toHaveURL(/\/login/);
  });

  test("empty User ID and Password are refused", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByText("User ID is required")).toBeVisible();
    await expect(page.getByText("Password is required")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
