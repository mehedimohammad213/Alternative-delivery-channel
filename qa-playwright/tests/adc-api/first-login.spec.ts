import { expect, test } from "@playwright/test";
import { adcEnv } from "../../src/core/env";
import { callApi, pingApi } from "../../src/core/http";
import { adcPaths } from "../../src/projects/adc/api/paths";

test.describe("US-139478 First-time login API", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    const up = await pingApi(request);
    if (!up) testInfo.skip(true, "ADC API is not reachable.");
  });

  test("set-password with an empty form is refused", async ({ request }) => {
    const result = await callApi(request, "POST", adcPaths.firstLoginSetPassword, { data: {} });
    expect([400, 401, 422]).toContain(result.status);
  });

  test("normal Maker login does not require a password reset", async ({ request }, testInfo) => {
    testInfo.skip(!adcEnv.makerUsername || !adcEnv.makerPassword, "Set ADC_MAKER_* in .env.");
    const result = await callApi(request, "POST", adcPaths.login, {
      data: { username: adcEnv.makerUsername, password: adcEnv.makerPassword },
    });
    expect(result.status).toBe(200);
    expect(result.json.requiresPasswordReset).toBeFalsy();
    expect(result.json.tokens?.accessToken).toBeTruthy();
  });

  test("first-login user is asked to set a new password", async ({ request }, testInfo) => {
    testInfo.skip(
      !adcEnv.firstLoginUsername || !adcEnv.firstLoginPassword,
      "Set ADC_FIRST_LOGIN_USERNAME and ADC_FIRST_LOGIN_PASSWORD for a temporary-password user.",
    );
    const result = await callApi(request, "POST", adcPaths.login, {
      data: { username: adcEnv.firstLoginUsername, password: adcEnv.firstLoginPassword },
    });
    expect(result.status).toBe(200);
    expect(result.json.requiresPasswordReset).toBeTruthy();
    expect(result.json.tokens?.accessToken).toBeFalsy();
  });
});
