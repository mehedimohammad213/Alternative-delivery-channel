declare module "oracledb" {
  export interface Pool {
    getConnection(): Promise<Connection>;
    close(drainTime?: number): Promise<void>;
  }

  export interface Connection {
    execute(
      sql: string,
      bindParams?: unknown[],
      options?: { outFormat?: number },
    ): Promise<{ rows?: Record<string, unknown>[] }>;
    close(): Promise<void>;
  }

  export function createPool(config: {
    user: string;
    password: string;
    connectString: string;
  }): Promise<Pool>;

  const oracledb: {
    createPool: typeof createPool;
  };
  export default oracledb;
}
