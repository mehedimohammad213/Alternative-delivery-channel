import { expect, test } from "@playwright/test";
import { loginMaker } from "../../src/core/auth";
import { callApi, pingApi } from "../../src/core/http";
import { annotateDatabase, skipUnlessApiReady } from "../../src/core/ready";
import { adcPaths } from "../../src/projects/adc/api/paths";

test.describe("ADC API smoke", () => {
  test.beforeEach(async ({ request }, testInfo) => {
    annotateDatabase(testInfo);
    await skipUnlessApiReady(request, testInfo);
  });

  test("health endpoint is up @smoke", async ({ request }) => {
    expect(await pingApi(request)).toBeTruthy();
  });

  test("Maker can sign in and read identity @smoke", async ({ request }) => {
    const maker = await loginMaker(request);
    expect(maker.accessToken).toBeTruthy();

    const me = await callApi(request, "GET", adcPaths.me, { token: maker.accessToken });
    expect(me.status).toBe(200);
    expect(me.json.username).toBeTruthy();
    expect(Array.isArray(me.json.permissions)).toBeTruthy();
  });

  test("Maker can list Service Request Types @smoke", async ({ request }) => {
    const maker = await loginMaker(request);
    const list = await callApi(request, "GET", `${adcPaths.requestTypes}?page=0&size=20`, {
      token: maker.accessToken,
    });
    expect(list.status).toBe(200);
    expect(Array.isArray(list.json.items)).toBeTruthy();
  });
});
