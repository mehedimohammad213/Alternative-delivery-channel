import { queryOne, type DbRow } from "../../../core/db";

export async function findRow(
  table: { postgres: string; oracle: string },
  column: { postgres: string; oracle: string },
  value: string,
): Promise<DbRow | undefined> {
  return queryOne(
    {
      postgres: `SELECT * FROM ${table.postgres} WHERE ${column.postgres} = $1`,
      oracle: `SELECT * FROM ${table.oracle} WHERE ${column.oracle} = :1`,
    },
    [value],
  );
}

export async function findApprovalRequest(requestUuid: string): Promise<DbRow | undefined> {
  return findRow(
    { postgres: "wf_approval_request", oracle: "WF_APPROVAL_REQUEST" },
    { postgres: "id", oracle: "ID" },
    requestUuid,
  );
}

export async function findActiveSession(username: string): Promise<DbRow | undefined> {
  return queryOne(
    {
      postgres: `SELECT id, username, status FROM auth_session WHERE username = $1 AND status = 'ACTIVE'`,
      oracle: `SELECT ID, USERNAME, STATUS FROM AUTH_SESSION WHERE USERNAME = :1 AND STATUS = 'ACTIVE'`,
    },
    [username],
  );
}

export function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

export function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  return Number(value);
}
