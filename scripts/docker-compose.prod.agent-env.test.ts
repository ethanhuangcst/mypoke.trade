import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Regression: agent valuate calls getCard() which requires TCGDEX_BASE_URL.
 * Missing this env maps to MCP_FAILED / error.agent.valuate_failed in production.
 */
describe("docker-compose.prod.yml agent env", () => {
  it("should_pass_TCGDEX_BASE_URL_to_agent_service", () => {
    const yaml = readFileSync(
      resolve(process.cwd(), "docker-compose.prod.yml"),
      "utf8",
    );
    const agentBlock = yaml.split(/\n  rag:/)[0]?.split(/\n  agent:/)[1] ?? "";
    expect(agentBlock).toContain("TCGDEX_BASE_URL:");
  });
});
