import "server-only";

import { Pool } from "pg";

const globalForPostgres = globalThis as typeof globalThis & {
  toktrimPostgresPool?: Pool;
};

export function getPostgresPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (globalForPostgres.toktrimPostgresPool) {
    return globalForPostgres.toktrimPostgresPool;
  }

  const hostname = new URL(connectionString).hostname.toLowerCase();
  const isSupabase =
    hostname.endsWith(".supabase.co") ||
    hostname.endsWith(".pooler.supabase.com");

  const verifyTls = process.env.DATABASE_SSL_VERIFY !== "false";

  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    ...(isSupabase ? { ssl: { rejectUnauthorized: verifyTls } } : {}),
  });

  globalForPostgres.toktrimPostgresPool = pool;
  return pool;
}
