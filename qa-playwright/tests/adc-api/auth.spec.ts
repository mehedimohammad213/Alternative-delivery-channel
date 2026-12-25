import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout } from "../../src/core/auth";
import { closeDatabase, databaseEnabled } from "../../src/core/db";
import { adcEnv } from "../../src/core/env";
import { callApi } from "../../src/core/http";
import { skipUnlessApiReady } from "../../src/core/ready";
import { adcPaths } from "../../src/projects/adc/api/paths";
import { asText, findActiveSession } from "../../src/projects/adc/db/rows";

test.describe("US-137496 Login, authentication and session API", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    await skipUnlessApiReady(request, testInfo);
  });

  test.afterEach(async () => {
    await closeDatabase();
  });

  test("wrong password returns 401", async ({ request }) => {
    const result = await callApi(request, "POST", adcPaths.login, {
      data: { username: adcEnv.makerUsername, password: "wrong-password" },
    });
    expect(result.status).toBe(401);
  });

  test("list without a token returns 401", async ({ request }) => {
    const result = await callApi(request, "GET", adcPaths.requestTypes);
    expect(result.status).toBe(401);
  });

  test("Maker and Checker are different users and both can sign in", async ({ request }) => {
    const maker = await loginMaker(request);
    const checker = await loginChecker(request);
    expect(maker.username).not.toBe(checker.username);

    const makerMe = await callApi(request, "GET", adcPaths.me, { token: maker.accessToken });
    const checkerMe = await callApi(request, "GET", adcPaths.me, { token: checker.accessToken });
    expect(makerMe.status).toBe(200);
    expect(checkerMe.status).toBe(200);

    const session = await callApi(request, "GET", adcPaths.session, { token: maker.accessToken });
    expect(session.status).toBe(200);

    if (databaseEnabled()) {
      const row = await findActiveSession(adcEnv.makerUsername);
      expect(row).toBeTruthy();
      expect(asText(row?.status).toUpperCase()).toBe("ACTIVE");
    }

    await logout(request, maker);
    await logout(request, checker);
  });

  test("refresh issues a new access token", async ({ request }) => {
    const maker = await loginMaker(request);
    const refreshed = await callApi(request, "POST", adcPaths.refresh, {
      data: { refreshToken: maker.refreshToken },
    });
    expect(refreshed.status).toBe(200);
    expect(refreshed.json.accessToken).toBeTruthy();
    await logout(request, { ...maker, refreshToken: refreshed.json.refreshToken ?? maker.refreshToken });
  });

  test("logout ends the session", async ({ request }) => {
    const maker = await loginMaker(request);
    await logout(request, maker);
    const me = await callApi(request, "GET", adcPaths.me, { token: maker.accessToken });
    expect(me.status).toBe(401);
  });
});
