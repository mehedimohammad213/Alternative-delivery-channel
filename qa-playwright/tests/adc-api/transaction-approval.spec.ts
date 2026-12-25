import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout, type Session } from "../../src/core/auth";
import { callApi } from "../../src/core/http";
import { skipUnlessApiReady } from "../../src/core/ready";

test.describe("US-145535 and US-110188 Transaction Approval Queue API", () => {
  let maker: Session;
  let checker: Session;

  test.beforeAll(async ({ request }, testInfo) => {
    await skipUnlessApiReady(request, testInfo);
    maker = await loginMaker(request);
    checker = await loginChecker(request);
  });

  test.afterAll(async ({ request }) => {
    if (maker) await logout(request, maker);
    if (checker) await logout(request, checker);
  });

  test("queue without a token returns 401", async ({ request }) => {
    const result = await callApi(request, "GET", "/api/v1/adc/approval-queues/transaction-financial/requests");
    expect(result.status).toBe(401);
  });

  test("Checker can list pending and history reversal requests", async ({ request }) => {
    const pending = await callApi(
      request,
      "GET",
      "/api/v1/adc/approval-queues/transaction-financial/requests?view=PENDING&page=0&size=20",
      { token: checker.accessToken },
    );
    expect(pending.status, pending.text).toBe(200);

    const history = await callApi(
      request,
      "GET",
      "/api/v1/adc/approval-queues/transaction-financial/requests?view=HISTORY&page=0&size=20",
      { token: checker.accessToken },
    );
    expect(history.status, history.text).toBe(200);
  });

  test("reject without remarks is refused when a pending request exists", async ({ request }, testInfo) => {
    const pending = await callApi(
      request,
      "GET",
      "/api/v1/adc/approval-queues/transaction-financial/requests?view=PENDING&page=0&size=20",
      { token: checker.accessToken },
    );
    const item = (pending.json?.items ?? [])[0];
    testInfo.skip(!item?.requestUuid && !item?.uuid, "No pending reversal request is in the queue.");
    const requestUuid = item.requestUuid ?? item.uuid;
    const result = await callApi(
      request,
      "POST",
      `/api/v1/adc/approval-queues/transaction-financial/requests/${requestUuid}/reject`,
      { token: checker.accessToken, data: {} },
    );
    expect(result.status).toBe(422);
  });

  test("unknown request returns 404", async ({ request }) => {
    const result = await callApi(
      request,
      "GET",
      "/api/v1/adc/approval-queues/transaction-financial/requests/00000000-0000-0000-0000-000000000001",
      { token: checker.accessToken },
    );
    expect(result.status).toBe(404);
  });
});
