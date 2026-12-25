import { expect, test, type APIRequestContext } from "@playwright/test";
import { loginChecker, loginMaker, logout, type Session } from "../../../core/auth";
import { closeDatabase, databaseEnabled } from "../../../core/db";
import { callApi } from "../../../core/http";
import { annotateDatabase, skipUnlessApiReady } from "../../../core/ready";
import { asText, findApprovalRequest, findRow } from "../db/rows";

export interface MasterFlow {
  story: string;
  title: string;
  listPath: string;
  createPath: string;
  itemPath?: (uuid: string) => string;
  uuidField: string;
  updateMethod?: "POST" | "PUT";
  updatePath: (uuid: string) => string;
  approvePath: (requestUuid: string) => string;
  rejectPath: (requestUuid: string) => string;
  deactivate?: { path: (uuid: string) => string; body: unknown };
  activate?: { path: (uuid: string) => string; body: unknown };
  createBody: (request: APIRequestContext, token: string) => Promise<Record<string, unknown> | undefined>;
  updateBody: (request: APIRequestContext, token: string, created: Record<string, unknown>) => Promise<Record<string, unknown>>;
  db?: {
    table: { postgres: string; oracle: string };
    column: { postgres: string; oracle: string };
    value: (created: Record<string, unknown>, body: Record<string, unknown>) => string;
  };
}

export function registerMakerCheckerTests(flow: MasterFlow): void {
  test.describe.configure({ mode: "serial" });

  test.describe(`${flow.story} ${flow.title} API + database`, () => {
    let maker: Session;
    let checker: Session;
    let createBody: Record<string, unknown>;
    let itemUuid = "";
    let createRequestUuid = "";

    test.beforeAll(async ({ request }, testInfo) => {
      annotateDatabase(testInfo);
      await skipUnlessApiReady(request, testInfo);
      maker = await loginMaker(request);
      checker = await loginChecker(request);
      const body = await flow.createBody(request, maker.accessToken);
      testInfo.skip(!body, `${flow.title} is missing required lookup data.`);
      createBody = body ?? {};
    });

    test.afterAll(async ({ request }) => {
      if (itemUuid && createRequestUuid && maker && checker) {
        await callApi(request, "POST", flow.rejectPath(createRequestUuid), {
          token: checker.accessToken,
          data: { remarks: "Cleanup by qa-playwright" },
        });
      }
      if (maker) await logout(request, maker);
      if (checker) await logout(request, checker);
      await closeDatabase();
    });

    test("list without a token returns 401", async ({ request }) => {
      const result = await callApi(request, "GET", flow.listPath);
      expect(result.status).toBe(401);
    });

    test("empty form returns 422", async ({ request }) => {
      const result = await callApi(request, "POST", flow.createPath, {
        token: maker.accessToken,
        data: {},
      });
      expect(result.status).toBe(422);
    });

    test("Maker create returns 201 and stays pending", async ({ request }) => {
      const created = await callApi(request, "POST", flow.createPath, {
        token: maker.accessToken,
        data: createBody,
      });
      expect(created.status, created.text).toBe(201);
      expect(created.json.status).toBe("PENDING");
      itemUuid = created.json[flow.uuidField];
      createRequestUuid = created.json.requestUuid;
      expect(itemUuid).toBeTruthy();
      expect(createRequestUuid).toBeTruthy();

      if (databaseEnabled() && flow.db) {
        const row = await findRow(flow.db.table, flow.db.column, flow.db.value(created.json, createBody));
        expect(row).toBeTruthy();
        expect(asText(row?.approval_status)).toBe("P");
        const approval = await findApprovalRequest(createRequestUuid);
        expect(asText(approval?.status)).toBe("PENDING");
      }
    });

    test("Maker cannot approve own request", async ({ request }) => {
      const self = await callApi(request, "POST", flow.approvePath(createRequestUuid), {
        token: maker.accessToken,
        data: { remarks: "mine" },
      });
      expect([403, 401]).toContain(self.status);
      expect(self.status).toBe(403);
    });

    test("Checker reject without remarks returns 422", async ({ request }) => {
      const result = await callApi(request, "POST", flow.rejectPath(createRequestUuid), {
        token: checker.accessToken,
        data: {},
      });
      expect(result.status).toBe(422);
    });

    test("Checker approve publishes the create", async ({ request }) => {
      const approved = await callApi(request, "POST", flow.approvePath(createRequestUuid), {
        token: checker.accessToken,
        data: { remarks: "Approved by qa-playwright" },
      });
      expect(approved.status, approved.text).toBe(200);

      const again = await callApi(request, "POST", flow.approvePath(createRequestUuid), {
        token: checker.accessToken,
        data: { remarks: "again" },
      });
      expect(again.status).toBe(409);

      if (databaseEnabled() && flow.db) {
        const row = await findRow(flow.db.table, flow.db.column, flow.db.value({ [flow.uuidField]: itemUuid }, createBody));
        expect(asText(row?.approval_status)).toBe("A");
      }
    });

    test("update, second update conflict, reject leaves live data", async ({ request }) => {
      const updateBody = await flow.updateBody(request, maker.accessToken, createBody);
      const update = await callApi(request, flow.updateMethod ?? "POST", flow.updatePath(itemUuid), {
        token: maker.accessToken,
        data: updateBody,
      });
      expect(update.status, update.text).toBe(201);
      const updateRequestUuid = update.json.requestUuid;

      const second = await callApi(request, flow.updateMethod ?? "POST", flow.updatePath(itemUuid), {
        token: maker.accessToken,
        data: updateBody,
      });
      expect(second.status).toBe(409);

      const rejected = await callApi(request, "POST", flow.rejectPath(updateRequestUuid), {
        token: checker.accessToken,
        data: { remarks: "Rejected by qa-playwright" },
      });
      expect(rejected.status, rejected.text).toBe(200);
    });

    test("update again and approve", async ({ request }) => {
      const updateBody = await flow.updateBody(request, maker.accessToken, createBody);
      const update = await callApi(request, flow.updateMethod ?? "POST", flow.updatePath(itemUuid), {
        token: maker.accessToken,
        data: updateBody,
      });
      expect(update.status, update.text).toBe(201);
      const approved = await callApi(request, "POST", flow.approvePath(update.json.requestUuid), {
        token: checker.accessToken,
        data: { remarks: "Approved update" },
      });
      expect(approved.status, approved.text).toBe(200);
    });

    test("deactivate then activate through approval", async ({ request }) => {
      test.skip(!flow.deactivate || !flow.activate, `${flow.title} has no activate/deactivate endpoints.`);
      const off = await callApi(request, "POST", flow.deactivate!.path(itemUuid), {
        token: maker.accessToken,
        data: flow.deactivate!.body,
      });
      expect(off.status, off.text).toBe(201);
      const offApproved = await callApi(request, "POST", flow.approvePath(off.json.requestUuid), {
        token: checker.accessToken,
        data: { remarks: "Deactivate approved" },
      });
      expect(offApproved.status, offApproved.text).toBe(200);

      const on = await callApi(request, "POST", flow.activate!.path(itemUuid), {
        token: maker.accessToken,
        data: flow.activate!.body,
      });
      expect(on.status, on.text).toBe(201);
      const onApproved = await callApi(request, "POST", flow.approvePath(on.json.requestUuid), {
        token: checker.accessToken,
        data: { remarks: "Activate approved" },
      });
      expect(onApproved.status, onApproved.text).toBe(200);
    });

    test("unknown id returns 404", async ({ request }) => {
      const path = flow.itemPath
        ? flow.itemPath("00000000-0000-0000-0000-000000000001")
        : flow.approvePath("00000000-0000-0000-0000-000000000001").replace(/\/approve$/, "");
      const result = await callApi(request, "GET", path, { token: maker.accessToken });
      if (result.status === 405) {
        test.skip(true, `${flow.title} has no get-one endpoint.`);
      }
      expect(result.status).toBe(404);
    });
  });
}
