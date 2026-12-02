import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { serverEnv } from "@/server/env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __lowkiePool?: Pool; __lowkieDb?: Database };

function createPool(): Pool {
  const url = serverEnv().DATABASE_URL;
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return new Pool({
    connectionString: url,
    // Neon requires TLS; its connection strings include sslmode=require.
    ssl: isLocal ? undefined : { rejectUnauthorized: true },
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
}

/** Lazily-created shared database handle (one pool per server instance). */
export function getDb(): Database {
  if (!globalForDb.__lowkieDb) {
    globalForDb.__lowkiePool = createPool();
    globalForDb.__lowkieDb = drizzle(globalForDb.__lowkiePool, { schema });
  }
  return globalForDb.__lowkieDb;
}

export { schema };
