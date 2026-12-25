import { firstItem, uniqueDigits } from "../../src/projects/adc/api/lookups";
import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";

const binNumber = uniqueDigits(12);

registerMakerCheckerTests({
  story: "US-130743",
  title: "BIN Setup",
  listPath: "/api/v1/adc/bin-configurations?page=0&size=20",
  createPath: "/api/v1/adc/bin-configurations",
  itemPath: (uuid) => `/api/v1/adc/bin-configurations/${uuid}`,
  uuidField: "binUuid",
  updatePath: (uuid) => `/api/v1/adc/bin-configurations/${uuid}/update`,
  approvePath: (id) => `/api/v1/adc/bin-configurations/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/bin-configurations/approval-requests/${id}/reject`,
  deactivate: {
    path: (uuid) => `/api/v1/adc/bin-configurations/${uuid}/change-status`,
    body: { configurationStatus: "N", makerRemarks: "Paused by qa-playwright" },
  },
  activate: {
    path: (uuid) => `/api/v1/adc/bin-configurations/${uuid}/change-status`,
    body: { configurationStatus: "Y", makerRemarks: "Back by qa-playwright" },
  },
  createBody: async (request, token) => {
    const bank = await firstItem(request, token, "/api/v1/adc/bin-configurations/lookups/banks");
    if (!bank?.code && !bank?.bankCode) return undefined;
    return {
      binNumber,
      bankCode: bank.code ?? bank.bankCode,
      bankName: bank.name ?? bank.bankName,
      cardType: "DEBIT",
      configurationStatus: "Y",
      makerRemarks: "Created by qa-playwright",
    };
  },
  updateBody: async (_request, _token, created) => ({
    bankCode: created.bankCode,
    bankName: created.bankName,
    cardType: "CREDIT",
    configurationStatus: "Y",
    makerRemarks: "Updated by qa-playwright",
  }),
  db: {
    table: { postgres: "stp_card_bin", oracle: "STP_CARD_BIN" },
    column: { postgres: "bin_number", oracle: "BIN_NUMBER" },
    value: (_created, body) => String(body.binNumber),
  },
});
