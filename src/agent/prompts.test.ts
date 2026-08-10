import { describe, expect, it } from "vitest";
import {
  buildAgentMessages,
  buildUserPrompt,
  getPromptBundleFingerprint,
  getPromptsDirectory,
  isAgentTask,
  loadSystemPrompt,
  loadTaskPrompt,
} from "./prompts";

describe("agent prompts", () => {
  it("loads system prompt from src/prompts", () => {
    const system = loadSystemPrompt();
    expect(system).toContain("poketrade-agent");
    expect(system).toContain("finish_*");
    expect(system).toContain("No official claims");
  });

  it("loads all five task prompts", () => {
    expect(loadTaskPrompt("image_search")).toContain("finish_image_search");
    expect(loadTaskPrompt("suggest_condition")).toContain(
      "finish_condition_suggestion",
    );
    expect(loadTaskPrompt("valuate")).toContain("finish_valuation");
    expect(loadTaskPrompt("estimate_listing")).toContain(
      "finish_listing_estimate",
    );
    expect(loadTaskPrompt("translate")).toContain("finish_translation");
  });

  it("builds user prompt with task name, finish tool, and input JSON", () => {
    const user = buildUserPrompt("valuate", {
      tcgdex_card_id: "base1-4",
      condition_code: "LP",
      locale: "zh-CN",
    });

    expect(user).toContain("# Task: `valuate`");
    expect(user).toContain("Active task: `valuate`");
    expect(user).toContain("Required finish tool: `finish_valuation`");
    expect(user).toContain('"tcgdex_card_id": "base1-4"');
    expect(user).toContain('"condition_code": "LP"');
  });

  it("builds two-message harness payload", () => {
    const messages = buildAgentMessages({
      task: "translate",
      fields: { name: "Charizard", description: "Spits fire." },
      target_locale: "zh-CN",
    });

    expect(messages).toHaveLength(2);
    expect(messages[0]?.role).toBe("system");
    expect(messages[1]?.role).toBe("user");
    expect(messages[1]?.content).toContain("finish_translation");
  });

  it("validates agent task names", () => {
    expect(isAgentTask("valuate")).toBe(true);
    expect(isAgentTask("unknown")).toBe(false);
  });

  it("exposes prompts directory under src/prompts", () => {
    expect(getPromptsDirectory()).toMatch(/src[/\\]prompts$/);
  });

  it("produces stable prompt bundle fingerprint", () => {
    const a = getPromptBundleFingerprint();
    const b = getPromptBundleFingerprint();
    expect(a).toBe(b);
    expect(a.length).toBeGreaterThan(1000);
  });
});
