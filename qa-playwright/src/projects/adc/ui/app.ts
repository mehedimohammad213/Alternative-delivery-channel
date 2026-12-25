import type { Page } from "@playwright/test";
import { adcEnv } from "../../../core/env";

export async function signIn(page: Page, username: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("User ID").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 20_000 });
}

export async function openServiceRequestPage(page: Page): Promise<void> {
  await page.goto("/approvals/configuration/service-request-configuration");
  await page.getByRole("heading", { name: "Service Request Configuration" }).waitFor();
}

export async function createRequestTypeOnUi(page: Page, code: string, name: string): Promise<void> {
  await page.getByRole("button", { name: "Create New" }).click();
  await page.getByLabel("Request Type Code").fill(code);
  await page.getByLabel("Request Type Name").fill(name);

  const applicability = page.locator("#srt-applicability");
  await applicability.waitFor();
  const applicabilityValue = await applicability.locator("option").nth(1).getAttribute("value");
  if (!applicabilityValue) throw new Error("No Request Applicability option is available.");
  await applicability.selectOption(applicabilityValue);

  const department = page.locator("#srt-department");
  const departmentValue = await department.locator("option").nth(1).getAttribute("value");
  if (!departmentValue) throw new Error("No Responsible Department option is available.");
  await department.selectOption(departmentValue);

  await page.getByRole("group", { name: "Banking Channels" }).getByRole("button").first().click();
  await page.getByRole("group", { name: "Banking Segments" }).getByRole("button").first().click();
  await page.getByRole("radiogroup", { name: "Charge Applicable" }).getByRole("radio", { name: "No" }).click();
  await page.getByRole("button", { name: "Submit for Approval" }).click();
}

export function uiOrigin(): string {
  return adcEnv.uiBaseUrl;
}
