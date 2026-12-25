import { todayDhaka } from "../../src/projects/adc/api/lookups";
import { uniqueCode } from "../../src/projects/adc/api/payloads";
import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";

const userId = uniqueCode("NBFI");

registerMakerCheckerTests({
  story: "US-108772",
  title: "Operating Limit",
  listPath: "/api/v1/adc/operating-limits?page=0&size=20",
  createPath: "/api/v1/adc/operating-limits",
  itemPath: (uuid) => `/api/v1/adc/operating-limits/${uuid}`,
  uuidField: "operatingLimitUuid",
  updatePath: (uuid) => `/api/v1/adc/operating-limits/${uuid}/update`,
  approvePath: (id) => `/api/v1/adc/operating-limits/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/operating-limits/approval-requests/${id}/reject`,
  deactivate: { path: (uuid) => `/api/v1/adc/operating-limits/${uuid}/deactivate`, body: { remarks: "Paused" } },
  activate: { path: (uuid) => `/api/v1/adc/operating-limits/${uuid}/activate`, body: { remarks: "Back" } },
  createBody: async () => ({
    limitScope: "INDIVIDUAL",
    bankingChannels: ["NBFI"],
    bankingSegments: ["CBS"],
    operationTypeCode: "SVC-NPSB",
    customerUserId: userId,
    limitType: "DAILY",
    maximumAmount: 50000,
    totalLimit: 200000,
    configurationStatus: "ACTIVE",
    effectiveFrom: todayDhaka(),
    remarks: "Created by qa-playwright",
  }),
  updateBody: async () => ({
    limitScope: "INDIVIDUAL",
    bankingChannels: ["NBFI"],
    bankingSegments: ["CBS"],
    operationTypeCode: "SVC-NPSB",
    customerUserId: userId,
    limitType: "DAILY",
    maximumAmount: 60000,
    totalLimit: 300000,
    configurationStatus: "ACTIVE",
    effectiveFrom: todayDhaka(),
    remarks: "Updated by qa-playwright",
  }),
  db: {
    table: { postgres: "stp_operating_limit", oracle: "STP_OPERATING_LIMIT" },
    column: { postgres: "operating_limit_id", oracle: "OPERATING_LIMIT_ID" },
    value: (created) => String(created.operatingLimitUuid),
  },
});
