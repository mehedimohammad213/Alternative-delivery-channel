import { adcEnv, hasDatabaseConfig } from "./env";

export interface DbRow {
  [column: string]: unknown;
}

let postgresPool: import("pg").Pool | undefined;
let oraclePool: import("oracledb").Pool | undefined;

function normalizeRow(row: DbRow): DbRow {
  const out: DbRow = {};
  for (const [key, value] of Object.entries(row)) {
    out[key.toLowerCase()] = value;
  }
  return out;
}

async function getPostgresPool(): Promise<import("pg").Pool> {
  if (!postgresPool) {
    const { Pool } = await import("pg");
    postgresPool = new Pool({ connectionString: adcEnv.dbUrl });
  }
  return postgresPool;
}

async function getOraclePool(): Promise<import("oracledb").Pool> {
  if (!oraclePool) {
    const oracledb = await import("oracledb");
    oraclePool = await oracledb.default.createPool({
      user: adcEnv.dbUser,
      password: adcEnv.dbPassword,
      connectString: adcEnv.dbConnectString,
    });
  }
  return oraclePool;
}

export function databaseEnabled(): boolean {
  return hasDatabaseConfig();
}

export async function query(sql: { postgres: string; oracle: string }, params: unknown[] = []): Promise<DbRow[]> {
  if (!databaseEnabled()) {
    throw new Error("Database is not configured. Set ADC_DB_URL or Oracle credentials in .env.");
  }

  if (adcEnv.dbType === "oracle") {
    const pool = await getOraclePool();
    const connection = await pool.getConnection();
    try {
      const result = await connection.execute(sql.oracle, params, { outFormat: 4002 });
      return ((result.rows ?? []) as DbRow[]).map(normalizeRow);
    } finally {
      await connection.close();
    }
  }

  const pool = await getPostgresPool();
  const result = await pool.query(sql.postgres, params);
  return result.rows.map(normalizeRow);
}

export async function queryOne(
  sql: { postgres: string; oracle: string },
  params: unknown[] = [],
): Promise<DbRow | undefined> {
  const rows = await query(sql, params);
  return rows[0];
}

export async function closeDatabase(): Promise<void> {
  if (postgresPool) {
    await postgresPool.end();
    postgresPool = undefined;
  }
  if (oraclePool) {
    await oraclePool.close(0);
    oraclePool = undefined;
  }
}
