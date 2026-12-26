import { expect, type Page } from "@playwright/test";
import { signIn } from "./app";
import { adcEnv } from "../../../core/env";

export async function signInMaker(page: Page): Promise<void> {
  await signIn(page, adcEnv.makerUsername, adcEnv.makerPassword);
}

export async function openCreateForm(page: Page, path: string, heading: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: heading })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Create New" }).click();
  await expect(page.getByRole("button", { name: "Submit for Approval" })).toBeVisible();
}

export async function expectRequiredLabels(page: Page, labels: string[]): Promise<void> {
  for (const label of labels) {
    await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  }
}

export async function expectEmptySubmitBlocked(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Submit for Approval" }).click();
  await expect(page.getByRole("button", { name: "Submit for Approval" })).toBeVisible();
  await expect(
    page.getByText(/required|complete all required|correct the highlighted|Please select|Please enter|can't be empty/i).first(),
  ).toBeVisible();
}
