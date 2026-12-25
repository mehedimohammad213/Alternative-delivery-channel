import { expect, test } from "@playwright/test";
import { loginMaker, logout, type Session } from "../../src/core/auth";
import { callApi } from "../../src/core/http";
import { skipUnlessApiReady } from "../../src/core/ready";

test.describe("US-146481 Dispute Pending List and History API", () => {
  let maker: Session;

  test.beforeAll(async ({ request }, testInfo) => {
    await skipUnlessApiReady(request, testInfo);
    maker = await loginMaker(request);
  });

  test.afterAll(async ({ request }) => {
    if (maker) await logout(request, maker);
  });

  test("pending list without a token returns 401", async ({ request }) => {
    const result = await callApi(request, "GET", "/api/v1/adc/disputes/pending");
    expect(result.status).toBe(401);
  });

  test("Maker can read pending list and history", async ({ request }) => {
    const pending = await callApi(request, "GET", "/api/v1/adc/disputes/pending?page=0&size=20", {
      token: maker.accessToken,
    });
    expect(pending.status, pending.text).toBe(200);

    const history = await callApi(request, "GET", "/api/v1/adc/disputes/history?page=0&size=20", {
      token: maker.accessToken,
    });
    expect(history.status, history.text).toBe(200);
  });

  test("unknown pending dispute returns 404", async ({ request }) => {
    const result = await callApi(
      request,
      "GET",
      "/api/v1/adc/disputes/pending/00000000-0000-0000-0000-000000000001",
      { token: maker.accessToken },
    );
    expect(result.status).toBe(404);
  });
});
