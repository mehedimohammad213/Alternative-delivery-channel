import { expect, test } from "@playwright/test";
import { loginMaker, logout } from "../../src/core/auth";
import { adcEnv } from "../../src/core/env";
import { callApi } from "../../src/core/http";
import { skipUnlessApiReady } from "../../src/core/ready";
import { adcPaths } from "../../src/projects/adc/api/paths";

test.describe("US-137498 Change password API", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    await skipUnlessApiReady(request, testInfo);
  });

  test("change password without a token returns 401", async ({ request }) => {
    const result = await callApi(request, "POST", adcPaths.changePassword, {
      data: {
        currentPassword: adcEnv.makerPassword,
        newPassword: "NewSecure@9876",
        confirmPassword: "NewSecure@9876",
      },
    });
    expect(result.status).toBe(401);
  });

  test("wrong current password is refused and the Maker can still sign in", async ({ request }) => {
    const maker = await loginMaker(request);
    const result = await callApi(request, "POST", adcPaths.changePassword, {
      token: maker.accessToken,
      data: {
        currentPassword: "definitely-wrong",
        newPassword: "NewSecure@9876",
        confirmPassword: "NewSecure@9876",
      },
    });
    expect([400, 401, 422]).toContain(result.status);
    await logout(request, maker);

    const again = await loginMaker(request);
    expect(again.accessToken).toBeTruthy();
    await logout(request, again);
  });

  test("mismatched confirm password is refused", async ({ request }) => {
    const maker = await loginMaker(request);
    const result = await callApi(request, "POST", adcPaths.changePassword, {
      token: maker.accessToken,
      data: {
        currentPassword: adcEnv.makerPassword,
        newPassword: "NewSecure@9876",
        confirmPassword: "Different@9876",
      },
    });
    expect([400, 422]).toContain(result.status);
    await logout(request, maker);
  });
});
