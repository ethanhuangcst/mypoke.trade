/**
 * poke-rag — M06 retrieve HTTP server (ADR-006).
 * Usage from repo root: npm run rag
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { z } from "zod";
import { isAuthorized } from "./auth";
import { createRagPool } from "./db";
import { loadRepoEnv } from "./load-env";
import { retrieveBodySchema, retrieveChunks } from "./retrieve";

loadRepoEnv();

const PORT = Number(process.env.RAG_PORT ?? 3102);
const TOKEN = process.env.RAG_SERVICE_TOKEN ?? "";
const pool = createRagPool();

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(Buffer.from(c)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function unauthorized(res: ServerResponse) {
  sendJson(res, 401, {
    ok: false,
    error_code: "UNAUTHORIZED",
    message_key: "error.agent.unauthorized",
  });
}

async function handleRetrieve(req: IncomingMessage, res: ServerResponse) {
  if (!TOKEN) {
    console.error("[rag] RAG_SERVICE_TOKEN is not set");
    unauthorized(res);
    return;
  }
  if (!isAuthorized(req, TOKEN)) {
    unauthorized(res);
    return;
  }
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    const body = retrieveBodySchema.parse(json);
    const result = await retrieveChunks(pool, body);
    sendJson(res, 200, result);
  } catch (err) {
    if (err instanceof z.ZodError) {
      sendJson(res, 400, {
        ok: false,
        error_code: "SCHEMA_INVALID",
        message_key: "error.invalid_request",
      });
      return;
    }
    console.error("[rag] retrieve failed", err);
    sendJson(res, 200, {
      chunks: [],
      corpusVersion: Number(process.env.RAG_CORPUS_VERSION ?? 1),
      cacheHit: false,
    });
  }
}

async function handlePrefetch(req: IncomingMessage, res: ServerResponse) {
  if (!TOKEN) {
    console.error("[rag] RAG_SERVICE_TOKEN is not set");
    unauthorized(res);
    return;
  }
  if (!isAuthorized(req, TOKEN)) {
    unauthorized(res);
    return;
  }
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    const body = retrieveBodySchema.parse(json);
    // Prefetch runs the same retrieve path so the in-process cache is warmed.
    // Errors are swallowed: prefetch must never fail the caller, and the
    // browse response has already been flushed by the time this runs.
    await retrieveChunks(pool, body);
    sendJson(res, 200, { ok: true, cached: false });
  } catch (err) {
    if (err instanceof z.ZodError) {
      sendJson(res, 400, {
        ok: false,
        error_code: "SCHEMA_INVALID",
        message_key: "error.invalid_request",
      });
      return;
    }
    console.error("[rag] prefetch degraded", err);
    sendJson(res, 200, { ok: true, cached: false, degraded: true });
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const method = req.method ?? "GET";

  if (method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true, service: "poke-rag" });
    return;
  }

  if (method === "POST" && url.pathname === "/v1/retrieve") {
    void handleRetrieve(req, res);
    return;
  }

  if (method === "POST" && url.pathname === "/v1/prefetch") {
    void handlePrefetch(req, res);
    return;
  }

  sendJson(res, 404, {
    ok: false,
    error_code: "NO_MATCH",
    message_key: "error.invalid_request",
  });
});

server.listen(PORT, () => {
  console.log(`[poke-rag] listening on :${PORT}`);
});
