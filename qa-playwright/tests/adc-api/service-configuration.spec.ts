import { uniqueCode } from "../../src/projects/adc/api/payloads";
import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";

const code = uniqueCode("SVC");
const name = `QA Service ${code}`;

registerMakerCheckerTests({
  story: "US-105138",
  title: "Service Configuration",
  listPath: "/api/v1/adc/service-configurations?page=0&size=20",
  createPath: "/api/v1/adc/service-configurations",
  itemPath: (uuid) => `/api/v1/adc/service-configurations/${uuid}`,
  uuidField: "serviceUuid",
  updateMethod: "PUT",
  updatePath: (uuid) => `/api/v1/adc/service-configurations/${uuid}`,
  approvePath: (id) => `/api/v1/adc/service-configurations/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/service-configurations/approval-requests/${id}/reject`,
  deactivate: { path: (uuid) => `/api/v1/adc/service-configurations/${uuid}/deactivate`, body: {} },
  activate: { path: (uuid) => `/api/v1/adc/service-configurations/${uuid}/activate`, body: {} },
  createBody: async () => ({
    serviceCode: code,
    serviceName: name,
    active: true,
    supportsScheduling: false,
    cutoffTimeApplicable: true,
    bankingSegmentCodes: ["CBS"],
    channelSettings: [{ bankingChannelCode: "RETAIL_IB", active: true, scheduledPaymentAllowed: false }],
    remarks: "Created by qa-playwright",
  }),
  updateBody: async () => ({
    serviceName: `${name} Renamed`,
    active: true,
    supportsScheduling: false,
    cutoffTimeApplicable: false,
    bankingSegmentCodes: ["CBS"],
    channelSettings: [{ bankingChannelCode: "RETAIL_IB", active: true, scheduledPaymentAllowed: false }],
    remarks: "Updated by qa-playwright",
  }),
  db: {
    table: { postgres: "stp_service", oracle: "STP_SERVICE" },
    column: { postgres: "service_code", oracle: "SERVICE_CODE" },
    value: (_created, body) => String(body.serviceCode),
  },
});
