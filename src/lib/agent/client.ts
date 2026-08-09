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

const DEFAULT_TIMEOUT_MS = 25_000;
const VALUATE_TIMEOUT_MS = 30_000;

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
      return {
        ok: false,
        error_code: body.error_code ?? "LLM_FAILED",
        retryable: Boolean(body.retryable),
        message_key: body.message_key ?? "error.agent.valuate_failed",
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
