export const adcPaths = {
  login: "/api/v1/auth/login",
  refresh: "/api/v1/auth/refresh",
  logout: "/api/v1/auth/logout",
  me: "/api/v1/identity/me",
  channels: "/api/v1/adc/banking-channels",
  segments: "/api/v1/adc/banking-segments",
  applicabilities: "/api/v1/adc/request-applicabilities",
  departments: "/api/v1/adc/responsible-departments",
  requestTypes: "/api/v1/adc/service-request-types",
  requestType: (uuid: string) => `/api/v1/adc/service-request-types/${uuid}`,
  requestTypeUpdate: (uuid: string) => `/api/v1/adc/service-request-types/${uuid}/update`,
  requestTypeActivate: (uuid: string) => `/api/v1/adc/service-request-types/${uuid}/activate`,
  requestTypeDeactivate: (uuid: string) => `/api/v1/adc/service-request-types/${uuid}/deactivate`,
  requestTypeVersions: (uuid: string) => `/api/v1/adc/service-request-types/${uuid}/versions`,
  requestTypeHistory: (uuid: string) => `/api/v1/adc/service-request-types/${uuid}/approval-requests`,
  requestTypeApprovals: "/api/v1/adc/service-request-types/approval-requests",
  approve: (requestUuid: string) =>
    `/api/v1/adc/service-request-types/approval-requests/${requestUuid}/approve`,
  reject: (requestUuid: string) =>
    `/api/v1/adc/service-request-types/approval-requests/${requestUuid}/reject`,
  published: (code: string) => `/api/v1/adc/integration/service-request-types/${code}`,
};
