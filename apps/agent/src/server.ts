/**
 * poketrade-agent — translate + valuate + image_search + suggest_condition HTTP server (ADR-006).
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
import { runEstimateListing, ListingExistsError } from "./estimate-listing";
import { runImageSearch } from "./image-search";
import { runSuggestCondition } from "./suggest-condition";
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
  image_ref: z.string().min(1).optional(),
});

const estimateListingBodySchema = z.object({
  tcgdex_card_id: z.string().min(1),
  locale: uiLocaleSchema.optional(),
  corpus_version: z.number().int().optional(),
});

const imageSearchBodySchema = z.object({
  image_ref: z.string().min(1),
  locale: uiLocaleSchema.optional(),
  // Optional: omit a specific exemplar file from the few-shot set (used by
  // leave-one-out eval so a card is never recognized against itself).
  exclude_exemplar_file: z.string().min(1).optional(),
});

const suggestConditionBodySchema = z.object({
  image_ref: z.string().min(1),
  locale: uiLocaleSchema.optional(),
  // Optional: omit a specific exemplar file from the few-shot set (used by
  // smoke:grading leave-one-out so a card is never graded against itself).
  exclude_exemplar_file: z.string().min(1).optional(),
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
  let body: z.infer<typeof valuateBodySchema>;
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    body = valuateBodySchema.parse(json);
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
    sendJson(res, 400, {
      ok: false,
      error_code: "SCHEMA_INVALID",
      retryable: false,
      message_key: "error.invalid_request",
    });
    return;
  }

  try {
    const result = await runValuate(body);
    sendJson(res, 200, { ok: true, task: "valuate", result });
  } catch (err) {
    // finish_valuation Zod failures must not look like a bad client request body.
    if (err instanceof z.ZodError) {
      console.error("[agent] valuate finish schema failed", err.flatten());
      sendJson(res, 502, {
        ok: false,
        error_code: "SCHEMA_INVALID",
        retryable: true,
        message_key: "error.agent.valuate_failed",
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

async function handleImageSearch(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    const body = imageSearchBodySchema.parse(json);
    const result = await runImageSearch(body);
    sendJson(res, 200, { ok: true, task: "image_search", result });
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
    if (msg === "VISION_FAILED") {
      sendJson(res, 422, {
        ok: false,
        error_code: "VISION_FAILED",
        retryable: true,
        message_key: "error.agent.image_search_failed",
      });
      return;
    }
    if (msg === "NO_MATCH") {
      const result =
        err instanceof Error &&
        "result" in err &&
        (err as { result?: unknown }).result
          ? (err as { result: unknown }).result
          : { candidates: [], clues: { confidence: 0 } };
      sendJson(res, 200, {
        ok: true,
        task: "image_search",
        result,
        empty: true,
      });
      return;
    }
    if (msg === "MCP_FAILED") {
      // Prefer clues-only 200 from runImageSearch; keep 502 only if no clues attached.
      const clues =
        err instanceof Error &&
        "clues" in err &&
        (err as { clues?: unknown }).clues
          ? (err as { clues: unknown }).clues
          : null;
      if (clues) {
        sendJson(res, 200, {
          ok: true,
          task: "image_search",
          result: { candidates: [], clues },
          empty: true,
        });
        return;
      }
      sendJson(res, 502, {
        ok: false,
        error_code: "MCP_FAILED",
        retryable: true,
        message_key: "error.agent.image_search_failed",
      });
      return;
    }
    console.error("[agent] image_search failed", err);
    sendJson(res, 502, {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.image_search_failed",
    });
  }
}

async function handleSuggestCondition(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    const body = suggestConditionBodySchema.parse(json);
    const result = await runSuggestCondition(body);
    sendJson(res, 200, { ok: true, task: "suggest_condition", result });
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
    if (msg === "VISION_FAILED") {
      sendJson(res, 422, {
        ok: false,
        error_code: "VISION_FAILED",
        retryable: true,
        message_key: "error.agent.suggest_condition_failed",
      });
      return;
    }
    console.error("[agent] suggest_condition failed", err);
    sendJson(res, 502, {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.suggest_condition_failed",
    });
  }
}

async function handleEstimateListing(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  let body: z.infer<typeof estimateListingBodySchema>;
  try {
    const raw = await readBody(req);
    const json = raw ? (JSON.parse(raw) as unknown) : {};
    body = estimateListingBodySchema.parse(json);
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) {
      sendJson(res, 400, {
        ok: false,
        error_code: "SCHEMA_INVALID",
        retryable: false,
        message_key: "error.invalid_request",
      });
      return;
    }
    sendJson(res, 400, {
      ok: false,
      error_code: "SCHEMA_INVALID",
      retryable: false,
      message_key: "error.invalid_request",
    });
    return;
  }

  try {
    const result = await runEstimateListing(body);
    sendJson(res, 200, { ok: true, task: "estimate_listing", result });
  } catch (err) {
    if (err instanceof ListingExistsError) {
      sendJson(res, 409, {
        ok: false,
        error_code: "LISTING_EXISTS",
        retryable: false,
        message_key: "error.agent.listing_exists",
        listing_usd: err.listingUsd,
      });
      return;
    }
    if (err instanceof z.ZodError) {
      console.error("[agent] estimate_listing finish schema failed", err.flatten());
      sendJson(res, 502, {
        ok: false,
        error_code: "SCHEMA_INVALID",
        retryable: true,
        message_key: "error.agent.estimate_listing_failed",
      });
      return;
    }
    const msg = err instanceof Error ? err.message : "";
    if (msg === "MCP_FAILED") {
      sendJson(res, 502, {
        ok: false,
        error_code: "MCP_FAILED",
        retryable: true,
        message_key: "error.agent.estimate_listing_failed",
      });
      return;
    }
    console.error("[agent] estimate_listing failed", err);
    sendJson(res, 502, {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.estimate_listing_failed",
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

  if (method === "POST" && url.pathname === "/v1/tasks/estimate_listing") {
    void handleEstimateListing(req, res);
    return;
  }

  if (method === "POST" && url.pathname === "/v1/tasks/image_search") {
    void handleImageSearch(req, res);
    return;
  }

  if (method === "POST" && url.pathname === "/v1/tasks/suggest_condition") {
    void handleSuggestCondition(req, res);
    return;
  }

  sendJson(res, 404, {
    ok: false,
    error_code: "LLM_FAILED",
    retryable: true,
    message_key: "error.agent.unavailable",
  });
});

server.listen(PORT, () => {
  console.log(`[poketrade-agent] listening on :${PORT}`);
});
