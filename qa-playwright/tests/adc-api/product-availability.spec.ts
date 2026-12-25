import { firstItem } from "../../src/projects/adc/api/lookups";
import { registerMakerCheckerTests } from "../../src/projects/adc/flow/maker-checker";

registerMakerCheckerTests({
  story: "US-126813",
  title: "DPS/FDR Product Availability",
  listPath: "/api/v1/adc/product-availabilities?page=0&size=20",
  createPath: "/api/v1/adc/product-availabilities",
  itemPath: (uuid) => `/api/v1/adc/product-availabilities/${uuid}`,
  uuidField: "availabilityUuid",
  updateMethod: "PUT",
  updatePath: (uuid) => `/api/v1/adc/product-availabilities/${uuid}`,
  approvePath: (id) => `/api/v1/adc/product-availabilities/approval-requests/${id}/approve`,
  rejectPath: (id) => `/api/v1/adc/product-availabilities/approval-requests/${id}/reject`,
  deactivate: { path: (uuid) => `/api/v1/adc/product-availabilities/${uuid}/deactivate`, body: { remarks: "Paused" } },
  activate: { path: (uuid) => `/api/v1/adc/product-availabilities/${uuid}/activate`, body: { remarks: "Back" } },
  createBody: async (request, token) => {
    const product = await firstItem(
      request,
      token,
      "/api/v1/adc/product-availabilities/products?productTypeCode=DPS&bankingSegmentCode=CBS",
    );
    if (!product?.productCode) return undefined;
    return {
      bankingSegmentCode: "CBS",
      productTypeCode: "DPS",
      productCode: product.productCode,
      productName: product.productName ?? product.name ?? "QA DPS Product",
      active: true,
      bankingChannelCodes: ["RETAIL_IB"],
      remarks: "Created by qa-playwright",
    };
  },
  updateBody: async (_request, _token, created) => ({
    ...created,
    bankingChannelCodes: ["RETAIL_IB", "CNB"],
    remarks: "Updated by qa-playwright",
  }),
  db: {
    table: { postgres: "stp_product_availability", oracle: "STP_PRODUCT_AVAILABILITY" },
    column: { postgres: "cbs_product_reference", oracle: "CBS_PRODUCT_REFERENCE" },
    value: (_created, body) => String(body.productCode),
  },
});
