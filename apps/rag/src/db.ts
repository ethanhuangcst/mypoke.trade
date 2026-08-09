import pg from "pg";

export function ragDatabaseUrl(): string {
  const url =
    process.env.RAG_DATABASE_URL ??
    "postgresql://mypoke:mypoke@127.0.0.1:5433/mypoke_rag";
  return url;
}

export function createRagPool(): pg.Pool {
  return new pg.Pool({
    connectionString: ragDatabaseUrl(),
    max: 4,
  });
}
