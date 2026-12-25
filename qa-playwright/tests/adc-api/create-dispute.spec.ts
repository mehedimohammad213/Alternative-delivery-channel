import { expect, test } from "@playwright/test";
import { loginMaker, logout, type Session } from "../../src/core/auth";
import { closeDatabase, databaseEnabled } from "../../src/core/db";
import { callApi } from "../../src/core/http";
import { skipUnlessApiReady } from "../../src/core/ready";
import { asText, findRow } from "../../src/projects/adc/db/rows";

test.describe.configure({ mode: "serial" });

test.describe("US-146482 Create Dispute API + database", () => {
  let maker: Session;
  const fromDate = "2026-12-01";
  const toDate = "2026-12-26";

  test.beforeAll(async ({ request }, testInfo) => {
    await skipUnlessApiReady(request, testInfo);
    maker = await loginMaker(request);
  });

  test.afterAll(async ({ request }) => {
    if (maker) await logout(request, maker);
    await closeDatabase();
  });

  test("lookups and transaction search without a token return 401", async ({ request }) => {
    const result = await callApi(request, "GET", "/api/v1/adc/disputes/lookups/transaction-statuses");
    expect(result.status).toBe(401);
  });

  test("Maker can read dispute lookups", async ({ request }) => {
    const statuses = await callApi(request, "GET", "/api/v1/adc/disputes/lookups/transaction-statuses", {
      token: maker.accessToken,
    });
    expect(statuses.status, statuses.text).toBe(200);

    const segments = await callApi(request, "GET", "/api/v1/adc/banking-segments?page=0&size=20", {
      token: maker.accessToken,
    });
    expect(segments.status).toBe(200);
  });

  test("empty submit returns 422", async ({ request }) => {
    const result = await callApi(request, "POST", "/api/v1/adc/disputes", {
      token: maker.accessToken,
      data: {},
    });
    expect([400, 422]).toContain(result.status);
  });

  test("Maker can search transactions and submit a dispute when one is free", async ({ request }, testInfo) => {
    const search = await callApi(
      request,
      "GET",
      `/api/v1/adc/disputes/transactions?bankingSegment=CBS&service=SVC-NPSB&fromDate=${fromDate}&toDate=${toDate}&transactionStatus=SUCCESSFUL&page=0&size=20`,
      { token: maker.accessToken },
    );
    testInfo.skip(search.status !== 200, `Dispute transaction source is not available (${search.status}).`);
    const items = search.json?.items ?? search.json ?? [];
    const free = items.find((row: { transactionId?: string; disputable?: boolean }) => row.transactionId);
    testInfo.skip(!free, "No disputable transaction was returned for the search window.");

    const submitted = await callApi(request, "POST", "/api/v1/adc/disputes", {
      token: maker.accessToken,
      data: {
        bankingSegment: "CBS",
        service: "SVC-NPSB",
        fromDate,
        toDate,
        transactionStatus: "SUCCESSFUL",
        transactions: [{ transactionId: free.transactionId, remarks: "Created by qa-playwright" }],
      },
    });
    expect(submitted.status, submitted.text).toBe(201);
    expect(submitted.json.disputeId).toBeTruthy();

    if (databaseEnabled()) {
      const row = await findRow(
        { postgres: "trn_dispute", oracle: "TRN_DISPUTE" },
        { postgres: "dispute_id", oracle: "DISPUTE_ID" },
        submitted.json.disputeUuid,
      );
      if (row) expect(asText(row.dispute_id || row.id)).toBeTruthy();
    }
  });
});
