import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout, type Session } from "../../src/core/auth";
import { closeDatabase, databaseEnabled } from "../../src/core/db";
import { callApi, callMultipart } from "../../src/core/http";
import { annotateDatabase, skipUnlessApiReady } from "../../src/core/ready";
import { uniqueCode } from "../../src/projects/adc/api/payloads";
import { asText, findApprovalRequest, findRow } from "../../src/projects/adc/db/rows";

test.describe.configure({ mode: "serial" });

test.describe("US-114866 Content and Branding API + database", () => {
  let maker: Session;
  let checker: Session;
  let contentUuid = "";
  let requestUuid = "";
  const title = `QA Notice ${uniqueCode("CN")}`;

  const notice = {
    contentType: "NOTICE",
    bankingChannelCode: "RETAIL_IB",
    status: "ACTIVE",
    languageCode: "EN",
    title,
    bodyText: "QA notice body",
    displayFrom: "2030-01-01T00:00:00Z",
    displayTo: "2030-02-01T00:00:00Z",
    remarks: "Created by qa-playwright",
  };

  test.beforeAll(async ({ request }, testInfo) => {
    annotateDatabase(testInfo);
    await skipUnlessApiReady(request, testInfo);
    maker = await loginMaker(request);
    checker = await loginChecker(request);
  });

  test.afterAll(async ({ request }) => {
    if (maker) await logout(request, maker);
    if (checker) await logout(request, checker);
    await closeDatabase();
  });

  test("list without a token returns 401", async ({ request }) => {
    const result = await callApi(request, "GET", "/api/v1/adc/content-branding/contents");
    expect(result.status).toBe(401);
  });

  test("empty form returns 422", async ({ request }) => {
    const result = await callMultipart(request, "POST", "/api/v1/adc/content-branding/contents", {}, maker.accessToken);
    expect(result.status).toBe(422);
  });

  test("Maker create notice stays pending", async ({ request }) => {
    const created = await callMultipart(
      request,
      "POST",
      "/api/v1/adc/content-branding/contents",
      notice,
      maker.accessToken,
    );
    expect(created.status, created.text).toBe(201);
    contentUuid = created.json.contentUuid;
    requestUuid = created.json.requestUuid;

    if (databaseEnabled()) {
      const row = await findRow(
        { postgres: "stp_digital_content", oracle: "STP_DIGITAL_CONTENT" },
        { postgres: "content_id", oracle: "CONTENT_ID" },
        contentUuid,
      );
      expect(asText(row?.approval_status)).toBe("P");
      const approval = await findApprovalRequest(requestUuid);
      expect(asText(approval?.status)).toBe("PENDING");
    }
  });

  test("Maker cannot approve own content", async ({ request }) => {
    const result = await callApi(request, "POST", `/api/v1/adc/content-branding/approval-requests/${requestUuid}/approve`, {
      token: maker.accessToken,
      data: { remarks: "mine" },
    });
    expect(result.status).toBe(403);
  });

  test("Checker approve content", async ({ request }) => {
    const result = await callApi(request, "POST", `/api/v1/adc/content-branding/approval-requests/${requestUuid}/approve`, {
      token: checker.accessToken,
      data: { remarks: "Approved by qa-playwright" },
    });
    expect(result.status, result.text).toBe(200);
  });

  test("unknown id returns 404", async ({ request }) => {
    const result = await callApi(
      request,
      "GET",
      "/api/v1/adc/content-branding/contents/00000000-0000-0000-0000-000000000001",
      { token: maker.accessToken },
    );
    expect(result.status).toBe(404);
  });
});
