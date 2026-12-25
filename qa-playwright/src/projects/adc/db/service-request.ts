import { queryOne, type DbRow } from "../../../core/db";

const byCode = {
  postgres: `SELECT request_type_id, configuration_id, request_type_code, request_type_name,
                    approval_status, change_action, change_version, effective_version,
                    is_active, charge_applicable, open_approval_request_id
             FROM stp_service_request_type
             WHERE request_type_code = $1`,
  oracle: `SELECT REQUEST_TYPE_ID, CONFIGURATION_ID, REQUEST_TYPE_CODE, REQUEST_TYPE_NAME,
                  APPROVAL_STATUS, CHANGE_ACTION, CHANGE_VERSION, EFFECTIVE_VERSION,
                  IS_ACTIVE, CHARGE_APPLICABLE, OPEN_APPROVAL_REQUEST_ID
           FROM STP_SERVICE_REQUEST_TYPE
           WHERE REQUEST_TYPE_CODE = :1`,
};

const approvalById = {
  postgres: `SELECT id, reference, action, status, maker_username, checker_username, checker_remarks
             FROM wf_approval_request
             WHERE id = $1`,
  oracle: `SELECT ID, REFERENCE, ACTION, STATUS, MAKER_USERNAME, CHECKER_USERNAME, CHECKER_REMARKS
           FROM WF_APPROVAL_REQUEST
           WHERE ID = :1`,
};

export async function findRequestTypeByCode(code: string): Promise<DbRow | undefined> {
  return queryOne(byCode, [code]);
}

export async function findApprovalRequest(requestUuid: string): Promise<DbRow | undefined> {
  return queryOne(approvalById, [requestUuid]);
}

export function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

export function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  return Number(value);
}
