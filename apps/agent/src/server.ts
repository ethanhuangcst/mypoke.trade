/**
 * poketrade-agent — translate + valuate HTTP server (ADR-006).
 * Usage from repo root: npm run agent
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { z } from "zod";
import {
  conditionCodeSchema,
  uiLocaleSchema,
} from "../../../src/agent/schemas";
import { isAuthorized } from "./auth";
import { loadRepoEnv } from "./load-env";
import { runTranslate } from "./translate";
import { runValuate } from "./valuate";

loadRepoEnv();

const PORT = Number(process.env.AGENT_PORT ?? process.env.PORT ?? 3101);
const TOKEN = process.env.AGENT_SERVICE_TOKEN ?? "";

const translateBodySchema = z.object({
  fields: z.record(z.string(), z.string()),
  source_locale: uiLocaleSchema.optional(),
  target_locale: uiLocaleSchema,
});

const valuateBodySchema = z.object({
  tcgdex_card_id: z.string().min(1),
  condition_code: conditionCodeSchema,
  locale: uiLocaleSchema.optional(),
  corpus_version: z.number().int().optional(),
});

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
    error_code: "LLM_FAILED",
    retryable: false,
    message_key: "error.agent.unauthorized",
  });
}

function requireAuth(req: IncomingMessage, res: ServerResponse): boolean {
  if (!TOKEN) {
    console.error("[agent] AGENT_SERVICE_TOKEN is not set");
    unauthorized(res);
    return false;
  }
  if (!isAuthorized(req, TOKEN)) {
    unauthorized(res);
    return false;
  }
  return true;
}

async function handleTranslate(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    const body = translateBodySchema.parse(json);
    const result = await runTranslate(body);
    sendJson(res, 200, { ok: true, task: "translate", result });
  } catch (err) {
    if (err instanceof z.ZodError) {
      sendJson(res, 400, {
        ok: false,
        error_code: "SCHEMA_INVALID",
        retryable: false,
        message_key: "error.invalid_request",
      });
      return;
    }
    console.error("[agent] translate failed", err);
    sendJson(res, 502, {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.translate_failed",
    });
  }
}

async function handleValuate(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    const body = valuateBodySchema.parse(json);
    const result = await runValuate(body);
    sendJson(res, 200, { ok: true, task: "valuate", result });
  } catch (err) {
    if (err instanceof z.ZodError) {
      sendJson(res, 400, {
        ok: false,
        error_code: "SCHEMA_INVALID",
        retryable: false,
        message_key: "error.invalid_request",
      });
      return;
    }
    const msg = err instanceof Error ? err.message : "";
    if (msg === "MCP_FAILED") {
      sendJson(res, 502, {
        ok: false,
        error_code: "MCP_FAILED",
        retryable: true,
        message_key: "error.agent.valuate_failed",
      });
      return;
    }
    console.error("[agent] valuate failed", err);
    sendJson(res, 502, {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.valuate_failed",
    });
  }
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const method = req.method ?? "GET";

  if (method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true, service: "poketrade-agent" });
    return;
  }

  if (method === "POST" && url.pathname === "/v1/tasks/translate") {
    void handleTranslate(req, res);
    return;
  }

  if (method === "POST" && url.pathname === "/v1/tasks/valuate") {
    void handleValuate(req, res);
    return;
  }

  sendJson(res, 404, {
    ok: false,
    error_code: "NO_MATCH",
    retryable: false,
    message_key: "error.invalid_request",
  });
});

server.listen(PORT, () => {
  console.log(`[poketrade-agent] listening on :${PORT}`);
});
