export const AGENT_TASKS = [
  "image_search",
  "suggest_condition",
  "valuate",
  "estimate_listing",
  "translate",
] as const;

export type AgentTask = (typeof AGENT_TASKS)[number];

export const CONDITION_CODES = ["NM", "LP", "MP", "HP", "DMG"] as const;

export type ConditionCode = (typeof CONDITION_CODES)[number];

export const UI_LOCALES = ["zh-CN", "ja", "en"] as const;

export type UiLocale = (typeof UI_LOCALES)[number];

export const AGENT_ERROR_CODES = [
  "NO_MATCH",
  "VISION_FAILED",
  "MCP_FAILED",
  "RAG_FAILED",
  "LLM_FAILED",
  "SCHEMA_INVALID",
  "DEADLINE",
  "LISTING_EXISTS",
] as const;

export type AgentErrorCode = (typeof AGENT_ERROR_CODES)[number];

export const FINISH_TOOLS: Record<AgentTask, string> = {
  image_search: "finish_image_search",
  suggest_condition: "finish_condition_suggestion",
  valuate: "finish_valuation",
  estimate_listing: "finish_listing_estimate",
  translate: "finish_translation",
};

export type AgentOrchestratorInput = {
  task: AgentTask;
  locale?: UiLocale;
  image_ref?: string;
  tcgdex_card_id?: string;
  condition_code?: ConditionCode;
  fields?: Record<string, string>;
  source_locale?: UiLocale;
  target_locale?: UiLocale;
  corpus_version?: string;
};

export type AgentMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
};
