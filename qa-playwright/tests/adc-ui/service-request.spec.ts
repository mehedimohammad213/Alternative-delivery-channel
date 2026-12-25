import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout } from "../../src/core/auth";
import { closeDatabase, databaseEnabled } from "../../src/core/db";
import { adcEnv } from "../../src/core/env";
import { callApi } from "../../src/core/http";
import { annotateDatabase, skipUnlessUiReady } from "../../src/core/ready";
import { adcPaths } from "../../src/projects/adc/api/paths";
import { uniqueCode } from "../../src/projects/adc/api/payloads";
import { asText, findRequestTypeByCode } from "../../src/projects/adc/db/service-request";
import { createRequestTypeOnUi, openServiceRequestPage, signIn } from "../../src/projects/adc/ui/app";

test.describe("ADC frontend Service Request + database", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    annotateDatabase(testInfo);
    await skipUnlessUiReady(request, testInfo);
  });

  test.afterEach(async () => {
    await closeDatabase();
  });

  test("Maker can open Service Request Configuration @smoke", async ({ page }) => {
    await signIn(page, adcEnv.makerUsername, adcEnv.makerPassword);
    await openServiceRequestPage(page);
    await expect(page.getByRole("button", { name: "Create New" })).toBeVisible();
  });

  test("Maker create stays pending on screen and in the database", async ({ page, request }) => {
    const code = uniqueCode("SRUI");
    const name = `QA UI ${code}`;

    await signIn(page, adcEnv.makerUsername, adcEnv.makerPassword);
    await openServiceRequestPage(page);
    await createRequestTypeOnUi(page, code, name);

    await page.getByRole("tab", { name: "My Requests" }).click();
    await expect(page.getByText(name).first()).toBeVisible({ timeout: 15_000 });

    if (databaseEnabled()) {
      const row = await findRequestTypeByCode(code);
      expect(row).toBeTruthy();
      expect(asText(row?.approval_status)).toBe("P");
      expect(asText(row?.request_type_name)).toBe(name);
    }

    const maker = await loginMaker(request);
    const checker = await loginChecker(request);
    const list = await callApi(request, "GET", `${adcPaths.requestTypes}?search=${encodeURIComponent(code)}&size=20`, {
      token: maker.accessToken,
    });
    const item = (list.json?.items ?? []).find((row: { code: string }) => row.code === code);
    if (item?.openRequestUuid) {
      await callApi(request, "POST", adcPaths.reject(item.openRequestUuid), {
        token: checker.accessToken,
        data: { remarks: "Cleanup by qa-playwright UI test" },
      });
    }
    await logout(request, maker);
    await logout(request, checker);
  });
});
