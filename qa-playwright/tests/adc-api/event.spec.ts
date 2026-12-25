import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";
import { uniqueCode } from "../../src/projects/adc/api/payloads";

const name = `QA Event ${uniqueCode("EVT")}`;

registerMakerCheckerTests({
  story: "US-139723",
  title: "Event",
  listPath: "/api/v1/adc/events?page=0&size=20",
  createPath: "/api/v1/adc/events",
  itemPath: (uuid) => `/api/v1/adc/events/${uuid}`,
  uuidField: "eventUuid",
  updatePath: (uuid) => `/api/v1/adc/events/${uuid}/update`,
  approvePath: (id) => `/api/v1/adc/events/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/events/approval-requests/${id}/reject`,
  deactivate: { path: (uuid) => `/api/v1/adc/events/${uuid}/deactivate`, body: { remarks: "Paused by qa-playwright" } },
  activate: { path: (uuid) => `/api/v1/adc/events/${uuid}/activate`, body: { remarks: "Back by qa-playwright" } },
  createBody: async () => ({
    name,
    bankingChannels: ["CNB"],
    bankingSegments: ["CBS"],
    eventStatus: "ACTIVE",
  }),
  updateBody: async () => ({
    name: `${name} Renamed`,
    bankingChannels: ["CNB", "RETAIL_IB"],
    bankingSegments: ["CBS"],
    eventStatus: "ACTIVE",
  }),
  db: {
    table: { postgres: "stp_banking_event", oracle: "STP_BANKING_EVENT" },
    column: { postgres: "event_name", oracle: "EVENT_NAME" },
    value: (_created, body) => String(body.name),
  },
});
