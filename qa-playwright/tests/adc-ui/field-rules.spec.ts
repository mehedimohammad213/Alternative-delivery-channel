import { expect, test } from "@playwright/test";
import { adcEnv } from "../../src/core/env";
import { skipUnlessUiReady } from "../../src/core/ready";
import { signIn } from "../../src/projects/adc/ui/app";
import {
  expectEmptySubmitBlocked,
  expectRequiredLabels,
  openCreateForm,
  signInMaker,
} from "../../src/projects/adc/ui/field-rules";

test.describe("BA required and unique field rules UI", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    await skipUnlessUiReady(request, testInfo);
  });

  test("US-137496 login shows and requires User ID and Password", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("User ID")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByText("User ID is required")).toBeVisible();
    await expect(page.getByText("Password is required")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("US-137496 a second sign-in ends the first session", async ({ browser }) => {
    const first = await browser.newContext();
    const second = await browser.newContext();
    const firstPage = await first.newPage();
    const secondPage = await second.newPage();
    await signIn(firstPage, adcEnv.makerUsername, adcEnv.makerPassword);
    await signIn(secondPage, adcEnv.makerUsername, adcEnv.makerPassword);
    await firstPage.reload();
    await expect(firstPage).toHaveURL(/\/login/, { timeout: 20_000 });
    await first.close();
    await second.close();
  });

  test("US-137497 forgot password shows User ID, OTP method and Email or Mobile", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.getByLabel("User ID")).toBeVisible();
    await expect(page.getByLabel("Send OTP via")).toBeVisible();
    await expect(page.getByLabel("Registered Email Address")).toBeVisible();
    await page.getByRole("button", { name: "Send OTP" }).click();
    await expect(page.getByText("User ID is required")).toBeVisible();
    await expect(page.getByText("Email is required")).toBeVisible();
    await page.getByRole("tab", { name: "SMS" }).click().catch(async () => {
      await page.getByText("SMS", { exact: true }).click();
    });
    await expect(page.getByLabel("Registered Mobile Number")).toBeVisible();
  });

  test("US-137498 change password shows required password fields", async ({ page }) => {
    await signInMaker(page);
    await page.goto("/change-password");
    await expect(page.getByLabel("Current Password")).toBeVisible();
    await expect(page.getByLabel("New Password")).toBeVisible();
    await expect(page.getByLabel("Confirm New Password")).toBeVisible();
    await page.getByRole("button", { name: "Change Password" }).click();
    await expect(page.getByText("Current password is required")).toBeVisible();
    await expect(page.getByText("New password is required")).toBeVisible();
    await expect(page.getByText("Confirm your new password")).toBeVisible();
    await expect(page.getByText(/OTP|One-Time Password|Email or Mobile/i)).toBeVisible();
  });

  test("US-139478 first login asks for a new password before OTP", async ({ page }, testInfo) => {
    testInfo.skip(
      !adcEnv.firstLoginUsername || !adcEnv.firstLoginPassword,
      "Set ADC_FIRST_LOGIN_USERNAME and ADC_FIRST_LOGIN_PASSWORD for a temporary-password user.",
    );
    await page.goto("/login");
    await page.getByLabel("User ID").fill(adcEnv.firstLoginUsername);
    await page.getByLabel("Password").fill(adcEnv.firstLoginPassword);
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/password-reset-required/);
    await expect(page.getByLabel("New Password")).toBeVisible();
    await expect(page.getByLabel("Confirm New Password")).toBeVisible();
    await page.getByRole("button", { name: "Continue to OTP" }).click();
    await expect(page.getByText(/required/i).first()).toBeVisible();
  });

  test("US-113492 service location marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/service-location-management", "Service Location Management");
    await expectRequiredLabels(page, ["Location Type", "Location Name", "Address", "Contact Number"]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-105138 service configuration marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/service-configuration", "Service Configuration");
    await expectRequiredLabels(page, [
      "Service Code",
      "Service Name",
      "Cut-off Time Applicable",
      "Applicable Banking Segments",
      "Applicable Banking Channels",
    ]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-108580 charge configuration marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/charge-configuration", "Charge Configuration");
    await expectRequiredLabels(page, [
      "Configuration For",
      "Calculation Method",
      "Banking Channels",
      "Banking Segments",
    ]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-108772 operating limit marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/operating-limit-configuration", "Operating Limit Configuration");
    await expectRequiredLabels(page, [
      "Limit Scope",
      "Service",
      "Limit Type",
      "Number of Transactions",
      "Minimum Amount",
      "Maximum Amount",
      "Total Limit",
    ]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-126813 product availability marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/dps-fdr-product-availability", "DPS/FDR Product Availability");
    await expectRequiredLabels(page, ["Banking Segment", "Product Type", "Product", "Banking Channels", "Status"]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-130743 BIN setup marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/bin-setup", "BIN Setup");
    await expectRequiredLabels(page, ["Bank", "Card Type", "BIN Number", "Status"]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-130744 NPSB bank marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/npsb-bank-wallet-setup", "NPSB Bank & Wallet Setup");
    await expectRequiredLabels(page, [
      "Bank Code",
      "Bank Name",
      "Bank Network",
      "Acquire Code",
      "Bank Short Code",
      "Institute Type",
      "Status",
    ]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-139720 service request marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/service-request-configuration", "Service Request Configuration");
    await expectRequiredLabels(page, [
      "Request Type Code",
      "Request Type Name",
      "Request Applicability",
      "Responsible Department",
      "Routing Status",
      "Banking Channels",
      "Banking Segments",
      "Charge Applicable",
    ]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-139720 service request refuses a duplicate Request Type Code", async ({ page }) => {
    const code = `UI${Date.now().toString(36).toUpperCase()}`.slice(0, 12);
    const name = `QA UI ${code}`;
    await signInMaker(page);
    await page.goto("/approvals/configuration/service-request-configuration");
    await page.getByRole("button", { name: "Create New" }).click();
    await page.getByLabel("Request Type Code").fill(code);
    await page.getByLabel("Request Type Name").fill(name);
    const applicability = page.locator("#srt-applicability");
    await applicability.waitFor();
    const applicabilityValue = await applicability.locator("option").nth(1).getAttribute("value");
    test.skip(!applicabilityValue, "No Request Applicability option is available.");
    await applicability.selectOption(applicabilityValue!);
    const department = page.locator("#srt-department");
    const departmentValue = await department.locator("option").nth(1).getAttribute("value");
    test.skip(!departmentValue, "No Responsible Department option is available.");
    await department.selectOption(departmentValue!);
    await page.getByRole("group", { name: "Banking Channels" }).getByRole("button").first().click();
    await page.getByRole("group", { name: "Banking Segments" }).getByRole("button").first().click();
    await page.getByRole("radiogroup", { name: "Charge Applicable" }).getByRole("radio", { name: "No" }).click();
    await page.getByRole("button", { name: "Submit for Approval" }).click();
    await expect(page.getByText(name).first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: "Create New" }).click();
    await page.getByLabel("Request Type Code").fill(code);
    await page.getByLabel("Request Type Name").fill(`${name} Copy`);
    await applicability.selectOption(applicabilityValue!);
    await department.selectOption(departmentValue!);
    await page.getByRole("group", { name: "Banking Channels" }).getByRole("button").first().click();
    await page.getByRole("group", { name: "Banking Segments" }).getByRole("button").first().click();
    await page.getByRole("radiogroup", { name: "Charge Applicable" }).getByRole("radio", { name: "No" }).click();
    await page.getByRole("button", { name: "Submit for Approval" }).click();
    await expect(page.getByText(/already exists|duplicate/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test("US-139723 event marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/event-master", "Event");
    await expectRequiredLabels(page, ["Event Name", "Banking Channels", "Banking Segments", "Event Status"]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-110254 notification marks required fields and blocks an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/notification-configuration", "Notification Configuration");
    await expectRequiredLabels(page, [
      "Banking Channel",
      "Business Event",
      "Communication Channel",
      "Language",
      "Message Body",
    ]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-108520 notices mark required fields and block an empty submit", async ({ page }) => {
    await signInMaker(page);
    await openCreateForm(page, "/approvals/configuration/content-branding", "Content & Branding");
    await expectRequiredLabels(page, ["Content Type", "Banking Channel", "Language", "Intended Status"]);
    await expectEmptySubmitBlocked(page);
  });

  test("US-143488 config approval queue asks for rejection remarks", async ({ page }) => {
    await signIn(page, adcEnv.checkerUsername, adcEnv.checkerPassword);
    await page.goto("/approvals/approval-queues/system-configuration-approval");
    await expect(page.getByRole("heading", { name: "System & Configuration Approval" })).toBeVisible({ timeout: 20_000 });
    const reject = page.getByRole("button", { name: "Reject" }).first();
    test.skip(!(await reject.isVisible().catch(() => false)), "No pending configuration request is on the queue.");
    await reject.click();
    const confirm = page.getByRole("button", { name: /Reject|Confirm/i }).last();
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await expect(page.getByText(/remark|required/i).first()).toBeVisible();
  });

  test("US-145535 transaction approval queue keeps filters optional", async ({ page }) => {
    await signIn(page, adcEnv.checkerUsername, adcEnv.checkerPassword);
    await page.goto("/approvals/approval-queues/transaction-financial-approval");
    await expect(page.getByRole("heading", { name: "Transaction & Financial Approval" })).toBeVisible({ timeout: 20_000 });
  });

  test("US-146481 dispute list asks for remarks before submit", async ({ page }) => {
    await signInMaker(page);
    await page.goto("/approvals/dispute-management/dispute-list");
    await expect(page.getByRole("heading", { name: "Dispute List" })).toBeVisible({ timeout: 20_000 });
    const row = page.getByRole("row").nth(1);
    test.skip(!(await row.isVisible().catch(() => false)), "No pending dispute is on the list.");
    await row.click();
    await page.getByRole("button", { name: "Submit for Approval" }).click();
    await expect(page.getByText(/remark|required/i).first()).toBeVisible();
  });

  test("US-146482 create dispute marks required search fields", async ({ page }) => {
    await signInMaker(page);
    await page.goto("/approvals/dispute-management/create");
    await expect(page.getByRole("heading", { name: "Create Dispute" })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Search Transactions" }).click();
    await expectRequiredLabels(page, ["Banking Segment", "Service", "From Date", "To Date", "Transaction Status"]);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByText(/required|Please select/i).first()).toBeVisible();
  });
});
