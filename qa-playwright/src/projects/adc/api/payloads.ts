export function uniqueCode(prefix = "SRQA"): string {
  return `${prefix}${Date.now().toString(36).toUpperCase()}`.slice(0, 30);
}

export function createRequestTypeBody(code: string, name = `QA Request ${code}`) {
  return {
    code,
    name,
    requestApplicability: "CASA_ACCOUNT_SPECIFIC",
    responsibleDepartment: "BRANCH_OPERATIONS",
    routingStatus: "ACTIVE",
    bankingChannels: ["CNB"],
    bankingSegments: ["CBS"],
    chargeApplicable: false,
    configurationStatus: "ACTIVE",
    makerRemarks: "Created by qa-playwright",
  };
}

export function updateRequestTypeBody(code: string) {
  return {
    name: `QA Request ${code} Renamed`,
    requestApplicability: "CASA_ACCOUNT_SPECIFIC",
    responsibleDepartment: "BRANCH_OPERATIONS",
    routingStatus: "ACTIVE",
    bankingChannels: ["CNB"],
    bankingSegments: ["CBS"],
    chargeApplicable: true,
    configurationStatus: "ACTIVE",
    makerRemarks: "Updated by qa-playwright",
  };
}
