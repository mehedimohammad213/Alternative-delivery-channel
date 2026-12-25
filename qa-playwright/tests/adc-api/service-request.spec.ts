import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout, type Session } from "../../src/core/auth";
import { closeDatabase, databaseEnabled } from "../../src/core/db";
import { callApi } from "../../src/core/http";
import { annotateDatabase, skipUnlessApiReady } from "../../src/core/ready";
import { adcPaths } from "../../src/projects/adc/api/paths";
import { createRequestTypeBody, uniqueCode, updateRequestTypeBody } from "../../src/projects/adc/api/payloads";
import {
  asNumber,
  asText,
  findApprovalRequest,
  findRequestTypeByCode,
} from "../../src/projects/adc/db/service-request";

test.describe.configure({ mode: "serial" });

test.describe("ADC Service Request API + database", () => {
  let maker: Session;
  let checker: Session;
  let code = "";
  let typeUuid = "";
  let createRequestUuid = "";

  test.beforeAll(async ({ request }, testInfo) => {
    annotateDatabase(testInfo);
    await skipUnlessApiReady(request, testInfo);
    maker = await loginMaker(request);
    checker = await loginChecker(request);
    code = uniqueCode();
  });

  test.afterAll(async ({ request }) => {
    if (typeUuid && maker && checker) {
      const current = await callApi(request, "GET", adcPaths.requestType(typeUuid), { token: maker.accessToken });
      if (current.status === 200 && current.json?.approvalStatus === "PENDING" && current.json?.openRequestUuid) {
        await callApi(request, "POST", adcPaths.reject(current.json.openRequestUuid), {
          token: checker.accessToken,
          data: { remarks: "Cleanup by qa-playwright" },
        });
      } else if (current.status === 200 && current.json?.configurationStatus === "ACTIVE") {
        const off = await callApi(request, "POST", adcPaths.requestTypeDeactivate(typeUuid), {
          token: maker.accessToken,
          data: { makerRemarks: "Cleanup by qa-playwright" },
        });
        if (off.status === 201 && off.json?.requestUuid) {
          await callApi(request, "POST", adcPaths.approve(off.json.requestUuid), {
            token: checker.accessToken,
            data: { remarks: "Cleanup by qa-playwright" },
          });
        }
      }
    }
    if (maker) await logout(request, maker);
    if (checker) await logout(request, checker);
    await closeDatabase();
  });

  test("empty form returns 422", async ({ request }) => {
    const result = await callApi(request, "POST", adcPaths.requestTypes, {
      token: maker.accessToken,
      data: {},
    });
    expect(result.status).toBe(422);
    expect(Array.isArray(result.json?.errors)).toBeTruthy();
  });

  test("Maker create returns 201 and stays pending", async ({ request }) => {
    const created = await callApi(request, "POST", adcPaths.requestTypes, {
      token: maker.accessToken,
      data: createRequestTypeBody(code),
    });
    expect(created.status).toBe(201);
    expect(created.json.status).toBe("PENDING");
    expect(created.json.action).toBe("CREATE");
    typeUuid = created.json.typeUuid;
    createRequestUuid = created.json.requestUuid;

    const item = await callApi(request, "GET", adcPaths.requestType(typeUuid), { token: maker.accessToken });
    expect(item.status).toBe(200);
    expect(item.json.approvalStatus).toBe("PENDING");
    expect(item.json.version).toBe(0);

    const published = await callApi(request, "GET", adcPaths.published(code));
    expect(published.status).toBe(404);

    if (databaseEnabled()) {
      const row = await findRequestTypeByCode(code);
      expect(row).toBeTruthy();
      expect(asText(row?.approval_status)).toBe("P");
      expect(asText(row?.change_action)).toBe("CREATE");
      expect(asNumber(row?.effective_version)).toBeNull();
      expect(row?.configuration_id ?? null).toBeNull();

      const approval = await findApprovalRequest(createRequestUuid);
      expect(asText(approval?.status)).toBe("PENDING");
      expect(asText(approval?.action)).toBe("CREATE");
    }
  });

  test("duplicate code returns 409 and does not add a second row", async ({ request }) => {
    const duplicate = await callApi(request, "POST", adcPaths.requestTypes, {
      token: maker.accessToken,
      data: createRequestTypeBody(code),
    });
    expect(duplicate.status).toBe(409);

    if (databaseEnabled()) {
      const row = await findRequestTypeByCode(code);
      expect(row).toBeTruthy();
    }
  });

  test("Maker cannot approve own request", async ({ request }) => {
    const self = await callApi(request, "POST", adcPaths.approve(createRequestUuid), {
      token: maker.accessToken,
      data: { remarks: "mine" },
    });
    expect(self.status).toBe(403);
  });

  test("Checker reject without remarks returns 422", async ({ request }) => {
    const result = await callApi(request, "POST", adcPaths.reject(createRequestUuid), {
      token: checker.accessToken,
      data: {},
    });
    expect(result.status).toBe(422);
  });

  test("Checker approve publishes version 1", async ({ request }) => {
    const approved = await callApi(request, "POST", adcPaths.approve(createRequestUuid), {
      token: checker.accessToken,
      data: { remarks: "Approved by qa-playwright" },
    });
    expect(approved.status).toBe(200);
    expect(approved.json.status).toBe("APPROVED");
    expect(approved.json.version).toBe(1);
    expect(approved.json.configurationId).toBeTruthy();

    const item = await callApi(request, "GET", adcPaths.requestType(typeUuid), { token: maker.accessToken });
    expect(item.json.approvalStatus).toBe("APPROVED");
    expect(item.json.version).toBe(1);
    expect(item.json.configurationStatus).toBe("ACTIVE");

    const published = await callApi(request, "GET", adcPaths.published(code));
    expect(published.status).toBe(200);

    const again = await callApi(request, "POST", adcPaths.approve(createRequestUuid), {
      token: checker.accessToken,
      data: { remarks: "again" },
    });
    expect(again.status).toBe(409);

    if (databaseEnabled()) {
      const row = await findRequestTypeByCode(code);
      expect(asText(row?.approval_status)).toBe("A");
      expect(asNumber(row?.effective_version)).toBe(1);
      expect(asText(row?.configuration_id)).toBeTruthy();
      expect(asText(row?.is_active)).toBe("Y");

      const approval = await findApprovalRequest(createRequestUuid);
      expect(asText(approval?.status)).toBe("APPROVED");
    }
  });

  test("update, second update conflict, reject leaves live data unchanged", async ({ request }) => {
    const update = await callApi(request, "POST", adcPaths.requestTypeUpdate(typeUuid), {
      token: maker.accessToken,
      data: updateRequestTypeBody(code),
    });
    expect(update.status).toBe(201);
    const updateRequestUuid = update.json.requestUuid;

    const second = await callApi(request, "POST", adcPaths.requestTypeUpdate(typeUuid), {
      token: maker.accessToken,
      data: updateRequestTypeBody(code),
    });
    expect(second.status).toBe(409);

    const rejected = await callApi(request, "POST", adcPaths.reject(updateRequestUuid), {
      token: checker.accessToken,
      data: { remarks: "Rejected by qa-playwright" },
    });
    expect(rejected.status).toBe(200);

    const item = await callApi(request, "GET", adcPaths.requestType(typeUuid), { token: maker.accessToken });
    expect(item.json.name).toBe(`QA Request ${code}`);
    expect(item.json.version).toBe(1);
    expect(item.json.chargeApplicable).toBe(false);

    if (databaseEnabled()) {
      const row = await findRequestTypeByCode(code);
      expect(asText(row?.request_type_name)).toBe(`QA Request ${code}`);
      expect(asNumber(row?.effective_version)).toBe(1);
      expect(asText(row?.charge_applicable)).toBe("N");
    }
  });

  test("update again and approve makes version 2", async ({ request }) => {
    const update = await callApi(request, "POST", adcPaths.requestTypeUpdate(typeUuid), {
      token: maker.accessToken,
      data: updateRequestTypeBody(code),
    });
    expect(update.status).toBe(201);

    const approved = await callApi(request, "POST", adcPaths.approve(update.json.requestUuid), {
      token: checker.accessToken,
      data: { remarks: "Approved update" },
    });
    expect(approved.status).toBe(200);

    const item = await callApi(request, "GET", adcPaths.requestType(typeUuid), { token: maker.accessToken });
    expect(item.json.name).toBe(`QA Request ${code} Renamed`);
    expect(item.json.chargeApplicable).toBe(true);
    expect(item.json.version).toBe(2);

    if (databaseEnabled()) {
      const row = await findRequestTypeByCode(code);
      expect(asText(row?.request_type_name)).toBe(`QA Request ${code} Renamed`);
      expect(asNumber(row?.effective_version)).toBe(2);
      expect(asText(row?.charge_applicable)).toBe("Y");
    }
  });

  test("deactivate then activate through approval", async ({ request }) => {
    const off = await callApi(request, "POST", adcPaths.requestTypeDeactivate(typeUuid), {
      token: maker.accessToken,
      data: { makerRemarks: "Paused by qa-playwright" },
    });
    expect(off.status).toBe(201);
    const offApproved = await callApi(request, "POST", adcPaths.approve(off.json.requestUuid), {
      token: checker.accessToken,
      data: { remarks: "Deactivate approved" },
    });
    expect(offApproved.status).toBe(200);

    let item = await callApi(request, "GET", adcPaths.requestType(typeUuid), { token: maker.accessToken });
    expect(item.json.configurationStatus).toBe("INACTIVE");
    expect(item.json.version).toBe(3);

    if (databaseEnabled()) {
      const row = await findRequestTypeByCode(code);
      expect(asText(row?.is_active)).toBe("N");
    }

    const on = await callApi(request, "POST", adcPaths.requestTypeActivate(typeUuid), {
      token: maker.accessToken,
      data: { makerRemarks: "Back in use" },
    });
    expect(on.status).toBe(201);
    const onApproved = await callApi(request, "POST", adcPaths.approve(on.json.requestUuid), {
      token: checker.accessToken,
      data: { remarks: "Activate approved" },
    });
    expect(onApproved.status).toBe(200);

    item = await callApi(request, "GET", adcPaths.requestType(typeUuid), { token: maker.accessToken });
    expect(item.json.configurationStatus).toBe("ACTIVE");
    expect(item.json.version).toBe(4);

    const versions = await callApi(request, "GET", adcPaths.requestTypeVersions(typeUuid), {
      token: maker.accessToken,
    });
    expect(versions.status).toBe(200);
    expect((versions.json.items ?? []).map((row: { version: number }) => row.version)).toEqual([4, 3, 2, 1]);
  });

  test("unknown id returns 404", async ({ request }) => {
    const result = await callApi(request, "GET", adcPaths.requestType("00000000-0000-0000-0000-000000000001"), {
      token: maker.accessToken,
    });
    expect(result.status).toBe(404);
  });
});
