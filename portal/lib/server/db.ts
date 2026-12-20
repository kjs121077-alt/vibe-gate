import "server-only";
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import pg from "pg";

let pool: Promise<pg.Pool> | undefined;

/** Connects as the table owner, which row level security does not filter. Used for writes only. */
export function getPool(): Promise<pg.Pool> {
  pool ??= createDatabaseConnector()
    .pgConfig()
    .then((config) => {
      const created = new pg.Pool(config);
      created.on("error", (error) => console.error("Idle database connection failed", error.message));
      return created;
    });
  // A failed first connection must not be remembered for the life of the process.
  pool.catch(() => (pool = undefined));
  return pool;
}

export type Tx = pg.PoolClient;

export async function transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await (await getPool()).connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    client.release();
    return result;
  } catch (error) {
    // A connection that cannot roll back is broken, so it leaves the pool.
    const broken = await client.query("rollback").then(() => false, () => true);
    client.release(broken);
    throw error;
  }
}
