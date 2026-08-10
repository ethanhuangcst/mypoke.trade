import type { UiLocale } from "@/agent/types";
import type { FinishPayloadByTask } from "@/agent/schemas";

export type AgentTranslateOk = {
  ok: true;
  task: "translate";
  result: FinishPayloadByTask["translate"];
};

export type AgentTranslateErr = {
  ok: false;
  error_code: string;
  retryable: boolean;
  message_key: string;
};

export type AgentTranslateResponse = AgentTranslateOk | AgentTranslateErr;

export type AgentValuateOk = {
  ok: true;
  task: "valuate";
  result: FinishPayloadByTask["valuate"];
};

export type AgentValuateErr = {
  ok: false;
  error_code: string;
  retryable: boolean;
  message_key: string;
};

export type AgentValuateResponse = AgentValuateOk | AgentValuateErr;

export type AgentEstimateListingOk = {
  ok: true;
  task: "estimate_listing";
  result: FinishPayloadByTask["estimate_listing"];
};

export type AgentEstimateListingErr = {
  ok: false;
  error_code: string;
  retryable: boolean;
  message_key: string;
  listing_usd?: number;
};

export type AgentEstimateListingResponse =
  | AgentEstimateListingOk
  | AgentEstimateListingErr;

export type AgentImageSearchOk = {
  ok: true;
  task: "image_search";
  result: FinishPayloadByTask["image_search"];
  empty?: boolean;
};

export type AgentImageSearchErr = {
  ok: false;
  error_code: string;
  retryable: boolean;
  message_key: string;
};

export type AgentImageSearchResponse = AgentImageSearchOk | AgentImageSearchErr;

export type AgentSuggestConditionOk = {
  ok: true;
  task: "suggest_condition";
  result: FinishPayloadByTask["suggest_condition"];
};

export type AgentSuggestConditionErr = {
  ok: false;
  error_code: string;
  retryable: boolean;
  message_key: string;
};

export type AgentSuggestConditionResponse =
  | AgentSuggestConditionOk
  | AgentSuggestConditionErr;

const DEFAULT_TIMEOUT_MS = 25_000;
const VALUATE_TIMEOUT_MS = 30_000;
const ESTIMATE_LISTING_TIMEOUT_MS = 30_000;
const IMAGE_SEARCH_TIMEOUT_MS = 45_000;
const SUGGEST_CONDITION_TIMEOUT_MS = 45_000;

function agentBaseUrl(): string {
  return (process.env.AGENT_BASE_URL ?? "http://127.0.0.1:3101").replace(
    /\/$/,
    "",
  );
}

function agentToken(): string {
  const token = process.env.AGENT_SERVICE_TOKEN;
  if (!token) {
    throw new Error("Missing env: AGENT_SERVICE_TOKEN");
  }
  return token;
}

export async function translateFields(input: {
  fields: Record<string, string>;
  target_locale: UiLocale;
  source_locale?: UiLocale;
  signal?: AbortSignal;
}): Promise<AgentTranslateResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  input.signal?.addEventListener("abort", onOuterAbort);

  try {
    const res = await fetch(`${agentBaseUrl()}/v1/tasks/translate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken()}`,
      },
      body: JSON.stringify({
        fields: input.fields,
        source_locale: input.source_locale ?? "en",
        target_locale: input.target_locale,
      }),
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => null)) as AgentTranslateResponse | null;
    if (!body || typeof body !== "object") {
      return {
        ok: false,
        error_code: "LLM_FAILED",
        retryable: true,
        message_key: "error.agent.translate_failed",
      };
    }
    if (!body.ok) {
      return {
        ok: false,
        error_code: body.error_code ?? "LLM_FAILED",
        retryable: Boolean(body.retryable),
        message_key: body.message_key ?? "error.agent.translate_failed",
      };
    }
    return body;
  } catch {
    return {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.translate_failed",
    };
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener("abort", onOuterAbort);
  }
}

export async function valuateCopy(input: {
  tcgdex_card_id: string;
  condition_code: string;
  locale?: UiLocale;
  image_ref?: string;
  signal?: AbortSignal;
}): Promise<AgentValuateResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VALUATE_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  input.signal?.addEventListener("abort", onOuterAbort);

  try {
    const res = await fetch(`${agentBaseUrl()}/v1/tasks/valuate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken()}`,
      },
      body: JSON.stringify({
        tcgdex_card_id: input.tcgdex_card_id,
        condition_code: input.condition_code,
        locale: input.locale,
        ...(input.image_ref ? { image_ref: input.image_ref } : {}),
      }),
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => null)) as AgentValuateResponse | null;
    if (!body || typeof body !== "object") {
      return {
        ok: false,
        error_code: "LLM_FAILED",
        retryable: true,
        message_key: "error.agent.valuate_failed",
      };
    }
    if (!body.ok) {
      let message_key = body.message_key ?? "error.agent.valuate_failed";
      // Finish-schema failures must never surface as「请求无效」.
      if (message_key === "error.invalid_request" && res.status !== 400) {
        message_key = "error.agent.valuate_failed";
      }
      return {
        ok: false,
        error_code: body.error_code ?? "LLM_FAILED",
        retryable: Boolean(body.retryable),
        message_key,
      };
    }
    return body;
  } catch {
    return {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.valuate_failed",
    };
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener("abort", onOuterAbort);
  }
}

export async function estimateListing(input: {
  tcgdex_card_id: string;
  locale?: UiLocale;
  signal?: AbortSignal;
}): Promise<AgentEstimateListingResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ESTIMATE_LISTING_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  input.signal?.addEventListener("abort", onOuterAbort);

  try {
    const res = await fetch(`${agentBaseUrl()}/v1/tasks/estimate_listing`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken()}`,
      },
      body: JSON.stringify({
        tcgdex_card_id: input.tcgdex_card_id,
        locale: input.locale,
      }),
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => null)) as
      | (AgentEstimateListingResponse & { listing_usd?: number })
      | null;
    if (!body || typeof body !== "object") {
      return {
        ok: false,
        error_code: "LLM_FAILED",
        retryable: true,
        message_key: "error.agent.estimate_listing_failed",
      };
    }
    if (!body.ok) {
      return {
        ok: false,
        error_code: body.error_code ?? "LLM_FAILED",
        retryable: Boolean(body.retryable),
        message_key: body.message_key ?? "error.agent.estimate_listing_failed",
        ...(typeof body.listing_usd === "number"
          ? { listing_usd: body.listing_usd }
          : {}),
      };
    }
    return body;
  } catch {
    return {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.estimate_listing_failed",
    };
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener("abort", onOuterAbort);
  }
}

export async function imageSearch(input: {
  image_ref: string;
  locale?: UiLocale;
  signal?: AbortSignal;
}): Promise<AgentImageSearchResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMAGE_SEARCH_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  input.signal?.addEventListener("abort", onOuterAbort);

  try {
    const res = await fetch(`${agentBaseUrl()}/v1/tasks/image_search`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken()}`,
      },
      body: JSON.stringify({
        image_ref: input.image_ref,
        locale: input.locale,
      }),
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => null)) as
      | AgentImageSearchResponse
      | null;
    if (!body || typeof body !== "object") {
      return {
        ok: false,
        error_code: "LLM_FAILED",
        retryable: true,
        message_key: "error.agent.image_search_failed",
      };
    }
    if (!body.ok) {
      let message_key =
        body.message_key ?? "error.agent.image_search_failed";
      // Legacy Agent 404 used invalid_request / NO_MATCH — never surface as「请求无效」.
      if (message_key === "error.invalid_request") {
        message_key =
          res.status === 404
            ? "error.agent.unavailable"
            : "error.agent.image_search_failed";
      } else if (res.status === 404 && message_key !== "error.agent.unavailable") {
        message_key = "error.agent.unavailable";
      }
      return {
        ok: false,
        error_code:
          res.status === 404
            ? "LLM_FAILED"
            : (body.error_code ?? "LLM_FAILED"),
        retryable: body.retryable ?? true,
        message_key,
      };
    }
    return body;
  } catch {
    return {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.image_search_failed",
    };
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener("abort", onOuterAbort);
  }
}

export async function suggestCondition(input: {
  image_ref: string;
  locale?: UiLocale;
  signal?: AbortSignal;
}): Promise<AgentSuggestConditionResponse> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    SUGGEST_CONDITION_TIMEOUT_MS,
  );
  const onOuterAbort = () => controller.abort();
  input.signal?.addEventListener("abort", onOuterAbort);

  try {
    const res = await fetch(`${agentBaseUrl()}/v1/tasks/suggest_condition`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken()}`,
      },
      body: JSON.stringify({
        image_ref: input.image_ref,
        locale: input.locale,
      }),
      signal: controller.signal,
    });

    const body = (await res.json().catch(() => null)) as
      | AgentSuggestConditionResponse
      | null;
    if (!body || typeof body !== "object") {
      return {
        ok: false,
        error_code: "LLM_FAILED",
        retryable: true,
        message_key: "error.agent.suggest_condition_failed",
      };
    }
    if (!body.ok) {
      let message_key =
        body.message_key ?? "error.agent.suggest_condition_failed";
      if (message_key === "error.invalid_request") {
        message_key =
          res.status === 404
            ? "error.agent.unavailable"
            : "error.agent.suggest_condition_failed";
      } else if (res.status === 404 && message_key !== "error.agent.unavailable") {
        message_key = "error.agent.unavailable";
      }
      return {
        ok: false,
        error_code:
          res.status === 404
            ? "LLM_FAILED"
            : (body.error_code ?? "LLM_FAILED"),
        retryable: body.retryable ?? true,
        message_key,
      };
    }
    return body;
  } catch {
    return {
      ok: false,
      error_code: "LLM_FAILED",
      retryable: true,
      message_key: "error.agent.suggest_condition_failed",
    };
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener("abort", onOuterAbort);
  }
}
