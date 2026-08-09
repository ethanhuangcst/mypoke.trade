import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var __mypokePgPool: Pool | undefined;
}

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }
  return new Pool({ connectionString });
}

export function getPool(): Pool {
  if (!global.__mypokePgPool) {
    global.__mypokePgPool = createPool();
  }
  return global.__mypokePgPool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export type AppDb = ReturnType<typeof getDb>;
