import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout, type Session } from "../../src/core/auth";
import { callApi } from "../../src/core/http";
import { skipUnlessApiReady } from "../../src/core/ready";
import { uniqueCode } from "../../src/projects/adc/api/payloads";

test.describe.configure({ mode: "serial" });

test.describe("US-143488 System and Configuration Approval Queue API", () => {
  let maker: Session;
  let checker: Session;
  let requestUuid = "";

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
    const result = await callApi(request, "GET", "/api/v1/adc/approval-queues/configuration/requests");
    expect(result.status).toBe(401);
  });

  test("Checker can list configuration types and pending requests", async ({ request }) => {
    const types = await callApi(request, "GET", "/api/v1/adc/approval-queues/configuration/types", {
      token: checker.accessToken,
    });
    expect(types.status, types.text).toBe(200);

    const list = await callApi(request, "GET", "/api/v1/adc/approval-queues/configuration/requests?page=0&size=20", {
      token: checker.accessToken,
    });
    expect(list.status, list.text).toBe(200);
  });

  test("Maker create appears in the Checker queue and can be approved there", async ({ request }) => {
    const created = await callApi(request, "POST", "/api/v1/adc/events", {
      token: maker.accessToken,
      data: {
        name: `QA Queue Event ${uniqueCode("Q")}`,
        bankingChannels: ["CNB"],
        bankingSegments: ["CBS"],
        eventStatus: "ACTIVE",
      },
    });
    expect(created.status, created.text).toBe(201);
    requestUuid = created.json.requestUuid;

    const detail = await callApi(
      request,
      "GET",
      `/api/v1/adc/approval-queues/configuration/requests/${requestUuid}`,
      { token: checker.accessToken },
    );
    expect(detail.status, detail.text).toBe(200);

    const self = await callApi(
      request,
      "POST",
      `/api/v1/adc/approval-queues/configuration/requests/${requestUuid}/approve`,
      { token: maker.accessToken, data: { remarks: "mine" } },
    );
    expect(self.status).toBe(403);

    const approved = await callApi(
      request,
      "POST",
      `/api/v1/adc/approval-queues/configuration/requests/${requestUuid}/approve`,
      { token: checker.accessToken, data: { remarks: "Approved from queue" } },
    );
    expect(approved.status, approved.text).toBe(200);
  });
});
