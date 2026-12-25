import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout, type Session } from "../../src/core/auth";
import { closeDatabase, databaseEnabled } from "../../src/core/db";
import { callApi } from "../../src/core/http";
import { annotateDatabase, skipUnlessApiReady } from "../../src/core/ready";
import { firstItem } from "../../src/projects/adc/api/lookups";
import { asText, findRow } from "../../src/projects/adc/db/rows";

test.describe.configure({ mode: "serial" });

test.describe("US-108580 Charge Configuration API + database", () => {
  let maker: Session;
  let checker: Session;
  let body: Record<string, unknown>;
  let uuid = "";

  test.beforeAll(async ({ request }, testInfo) => {
    annotateDatabase(testInfo);
    await skipUnlessApiReady(request, testInfo);
    maker = await loginMaker(request);
    checker = await loginChecker(request);
    const service = await firstItem(request, maker.accessToken, "/api/v1/adc/services?page=0&size=20");
    const serviceId = service?.uuid ?? service?.id ?? service?.code;
    testInfo.skip(!serviceId, "No service is available for a charge configuration.");
    body = {
      serviceId,
      calculationMethod: "FIXED",
      fixedChargeAmount: "25.0000",
      bankChargeValue: "15.0000",
      sslChargeValue: "10.0000",
      chargeChannelType: "MOBILE_APP",
      bankTypeCode: "CBS",
      roundDecimalPlaces: 2,
    };
  });

  test.afterAll(async ({ request }) => {
    if (maker) await logout(request, maker);
    if (checker) await logout(request, checker);
    await closeDatabase();
  });

  test("list without a token returns 401", async ({ request }) => {
    const result = await callApi(request, "GET", "/api/v1/adc/charge-configurations");
    expect(result.status).toBe(401);
  });

  test("empty form returns 422", async ({ request }) => {
    const result = await callApi(request, "POST", "/api/v1/adc/charge-configurations", {
      token: maker.accessToken,
      data: {},
    });
    expect([400, 422]).toContain(result.status);
  });

  test("Maker create stays pending", async ({ request }) => {
    const created = await callApi(request, "POST", "/api/v1/adc/charge-configurations", {
      token: maker.accessToken,
      data: body,
    });
    expect(created.status, created.text).toBe(201);
    uuid = created.json.uuid;
    expect(created.json.approvalStatus).toBe("P");

    if (databaseEnabled()) {
      const row = await findRow(
        { postgres: "stp_charge_rule", oracle: "STP_CHARGE_RULE" },
        { postgres: "charge_rule_id", oracle: "CHARGE_RULE_ID" },
        uuid,
      );
      expect(asText(row?.approval_status)).toBe("P");
    }
  });

  test("Maker cannot approve own charge", async ({ request }) => {
    const result = await callApi(request, "POST", `/api/v1/adc/charge-configurations/${uuid}/approve`, {
      token: maker.accessToken,
      data: { remarks: "mine" },
    });
    expect(result.status).toBe(403);
  });

  test("Checker reject without remarks returns 422", async ({ request }) => {
    const result = await callApi(request, "POST", `/api/v1/adc/charge-configurations/${uuid}/reject`, {
      token: checker.accessToken,
      data: {},
    });
    expect(result.status).toBe(422);
  });

  test("Checker approve charge", async ({ request }) => {
    const result = await callApi(request, "POST", `/api/v1/adc/charge-configurations/${uuid}/approve`, {
      token: checker.accessToken,
      data: { remarks: "Approved by qa-playwright" },
    });
    expect(result.status, result.text).toBe(200);
    expect(result.json.approvalStatus).toBe("A");
  });

  test("unknown id returns 404", async ({ request }) => {
    const result = await callApi(request, "GET", "/api/v1/adc/charge-configurations/00000000-0000-0000-0000-000000000001", {
      token: maker.accessToken,
    });
    expect(result.status).toBe(404);
  });
});
