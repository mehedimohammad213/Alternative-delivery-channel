import { callApi } from "../../src/core/http";
import { firstItem } from "../../src/projects/adc/api/lookups";
import { uniqueCode } from "../../src/projects/adc/api/payloads";
import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";

registerMakerCheckerTests({
  story: "US-110254",
  title: "Notification Configuration",
  listPath: "/api/v1/adc/notification-configurations/templates?page=0&size=20",
  createPath: "/api/v1/adc/notification-configurations/templates",
  itemPath: (uuid) => `/api/v1/adc/notification-configurations/templates/${uuid}`,
  uuidField: "templateUuid",
  updateMethod: "PUT",
  updatePath: (uuid) => `/api/v1/adc/notification-configurations/templates/${uuid}`,
  approvePath: (id) => `/api/v1/adc/notification-configurations/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/notification-configurations/approval-requests/${id}/reject`,
  deactivate: {
    path: (uuid) => `/api/v1/adc/notification-configurations/templates/${uuid}/deactivate`,
    body: { remarks: "Paused" },
  },
  activate: {
    path: (uuid) => `/api/v1/adc/notification-configurations/templates/${uuid}/activate`,
    body: { remarks: "Back" },
  },
  createBody: async (request, token) => {
    const events = await callApi(
      request,
      "GET",
      "/api/v1/adc/notification-configurations/business-events?bankingChannel=RETAIL_IB",
      { token },
    );
    const event = events.json?.events?.[0] ?? (await firstItem(request, token, "/api/v1/adc/events?page=0&size=20"));
    const eventId = event?.eventId ?? event?.code;
    if (!eventId) return undefined;
    return {
      bankingChannelCode: "RETAIL_IB",
      eventId,
      communicationMedium: "SMS",
      languageCode: "EN",
      status: "ACTIVE",
      messageBody: `QA alert ${uniqueCode("NT")}`,
      remarks: "Created by qa-playwright",
    };
  },
  updateBody: async (_request, _token, created) => ({
    ...created,
    messageBody: `${created.messageBody} updated`,
    remarks: "Updated by qa-playwright",
  }),
  db: {
    table: { postgres: "stp_notification_template", oracle: "STP_NOTIFICATION_TEMPLATE" },
    column: { postgres: "template_id", oracle: "TEMPLATE_ID" },
    value: (created) => String(created.templateUuid),
  },
});
