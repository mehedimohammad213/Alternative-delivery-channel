import { expect, test } from "@playwright/test";
import { adcEnv } from "../../src/core/env";
import { callApi, pingApi } from "../../src/core/http";
import { adcPaths } from "../../src/projects/adc/api/paths";

test.describe("US-137497 Forgot password and reset API", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    const up = await pingApi(request);
    if (!up) testInfo.skip(true, "ADC API is not reachable.");
  });

  test("password policy is public", async ({ request }) => {
    const result = await callApi(request, "GET", adcPaths.passwordPolicy);
    expect(result.status).toBe(200);
  });

  test("request OTP with an empty form returns 422", async ({ request }) => {
    const result = await callApi(request, "POST", adcPaths.requestOtp, { data: {} });
    expect([400, 422]).toContain(result.status);
  });

  test("verify OTP with a wrong code is refused", async ({ request }) => {
    const result = await callApi(request, "POST", adcPaths.verifyOtp, {
      data: { method: "EMAIL", contact: "nobody@example.com", otp: "000000" },
    });
    expect([400, 401, 404, 422]).toContain(result.status);
  });

  test("live OTP request runs only when a recovery contact is set", async ({ request }, testInfo) => {
    testInfo.skip(!adcEnv.recoveryContact, "Set ADC_RECOVERY_CONTACT to send a real OTP.");
    const result = await callApi(request, "POST", adcPaths.requestOtp, {
      data: { method: adcEnv.recoveryMethod, contact: adcEnv.recoveryContact },
    });
    expect([200, 202, 429]).toContain(result.status);
  });
});
