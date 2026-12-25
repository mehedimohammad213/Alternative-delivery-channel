import { uniqueDigits } from "../../src/projects/adc/api/lookups";
import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";

const bankCode = uniqueDigits(3);
const acquireCode = uniqueDigits(10);

registerMakerCheckerTests({
  story: "US-130744",
  title: "NPSB Bank and Wallet",
  listPath: "/api/v1/adc/npsb-banks?page=0&size=20",
  createPath: "/api/v1/adc/npsb-banks",
  itemPath: (uuid) => `/api/v1/adc/npsb-banks/${uuid}`,
  uuidField: "bankUuid",
  updatePath: (uuid) => `/api/v1/adc/npsb-banks/${uuid}/update`,
  approvePath: (id) => `/api/v1/adc/npsb-banks/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/npsb-banks/approval-requests/${id}/reject`,
  deactivate: { path: (uuid) => `/api/v1/adc/npsb-banks/${uuid}/deactivate`, body: { remarks: "Paused" } },
  activate: { path: (uuid) => `/api/v1/adc/npsb-banks/${uuid}/activate`, body: { remarks: "Back" } },
  createBody: async () => ({
    bankCode,
    bankName: `QA Bank ${bankCode}`,
    bankNetwork: "NPSB",
    acquireCode,
    bankShortCode: "QA",
    instituteType: "BANK",
    participantStatus: "ACTIVE",
    remarks: "Created by qa-playwright",
  }),
  updateBody: async () => ({
    bankName: `QA Bank ${bankCode} Renamed`,
    bankNetwork: "QCASH",
    acquireCode,
    bankShortCode: "QAB",
    instituteType: "BANK",
    remarks: "Updated by qa-playwright",
  }),
  db: {
    table: { postgres: "stp_bank_setup", oracle: "STP_BANK_SETUP" },
    column: { postgres: "bank_code", oracle: "BANK_CODE" },
    value: (_created, body) => String(body.bankCode),
  },
});
