import { firstCode, firstItem } from "../../src/projects/adc/api/lookups";
import { uniqueCode } from "../../src/projects/adc/api/payloads";
import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";

const code = uniqueCode("BR");
const name = `QA Branch ${code}`;

registerMakerCheckerTests({
  story: "US-113492",
  title: "Service Location",
  listPath: "/api/v1/adc/service-locations?page=0&size=20",
  createPath: "/api/v1/adc/service-locations",
  uuidField: "locationUuid",
  updateMethod: "PUT",
  updatePath: (uuid) => `/api/v1/adc/service-locations/${uuid}`,
  approvePath: (id) => `/api/v1/adc/service-locations/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/service-locations/approval-requests/${id}/reject`,
  deactivate: { path: (uuid) => `/api/v1/adc/service-locations/${uuid}/deactivate`, body: { remarks: "Paused" } },
  activate: { path: (uuid) => `/api/v1/adc/service-locations/${uuid}/activate`, body: { remarks: "Back" } },
  createBody: async (request, token) => {
    const city = await firstItem(request, token, "/api/v1/adc/service-locations/cities");
    const cityCode = city?.code ?? city?.cityCode;
    if (!cityCode) return undefined;
    const thana = await firstItem(
      request,
      token,
      `/api/v1/adc/service-locations/thanas?cityCode=${encodeURIComponent(cityCode)}`,
    );
    const thanaCode = thana?.code ?? thana?.thanaCode;
    const channel = (await firstCode(request, token, "/api/v1/adc/banking-channels?page=0&size=20")) ?? "CNB";
    if (!thanaCode) return undefined;
    return {
      locationTypeCode: "BRANCH",
      typeSpecificCode: code,
      typeSpecificName: name,
      address: "Road 1, QA",
      countryCode: city?.countryCode ?? "BGD",
      cityCode,
      thanaCode,
      contactNumber: "+8801712345678",
      emailAddress: "qa.location@example.com",
      active: true,
      bankingChannelCodes: [channel],
      remarks: "Created by qa-playwright",
    };
  },
  updateBody: async (_request, _token, created) => ({
    ...created,
    typeSpecificName: `${name} Renamed`,
    remarks: "Updated by qa-playwright",
  }),
  db: {
    table: { postgres: "stp_service_location", oracle: "STP_SERVICE_LOCATION" },
    column: { postgres: "type_specific_code", oracle: "TYPE_SPECIFIC_CODE" },
    value: (_created, body) => String(body.typeSpecificCode),
  },
});
