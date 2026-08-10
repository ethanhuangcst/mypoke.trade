import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AGENT_TASKS,
  FINISH_TOOLS,
  type AgentMessage,
  type AgentOrchestratorInput,
  type AgentTask,
} from "./types";

const PROMPTS_DIR = join(process.cwd(), "src/prompts");

const TASK_PROMPT_FILES: Record<AgentTask, string> = {
  image_search: "task-image-search.md",
  suggest_condition: "task-suggest-condition.md",
  valuate: "task-valuate.md",
  estimate_listing: "task-estimate-listing.md",
  translate: "task-translate.md",
};

let systemPromptCache: string | null = null;
const taskPromptCache = new Map<AgentTask, string>();

function readPrompt(relativePath: string): string {
  return readFileSync(join(PROMPTS_DIR, relativePath), "utf8").trim();
}

export function getPromptsDirectory(): string {
  return PROMPTS_DIR;
}

export function loadSystemPrompt(): string {
  if (!systemPromptCache) {
    systemPromptCache = readPrompt("agent-system.md");
  }
  return systemPromptCache;
}

export function loadTaskPrompt(task: AgentTask): string {
  const cached = taskPromptCache.get(task);
  if (cached) {
    return cached;
  }
  const content = readPrompt(TASK_PROMPT_FILES[task]);
  taskPromptCache.set(task, content);
  return content;
}

export function clearPromptCache(): void {
  systemPromptCache = null;
  taskPromptCache.clear();
}

export function buildUserPrompt(
  task: AgentTask,
  input: Omit<AgentOrchestratorInput, "task">,
): string {
  const taskPrompt = loadTaskPrompt(task);
  const finishTool = FINISH_TOOLS[task];
  const payload = JSON.stringify({ task, ...input }, null, 2);

  return [
    taskPrompt,
    "",
    "---",
    "",
    `Active task: \`${task}\``,
    `Required finish tool: \`${finishTool}\``,
    "",
    "## Orchestrator input (JSON)",
    "",
    "```json",
    payload,
    "```",
  ].join("\n");
}

export function buildAgentMessages(
  input: AgentOrchestratorInput,
): AgentMessage[] {
  const { task, ...rest } = input;
  return [
    { role: "system", content: loadSystemPrompt() },
    { role: "user", content: buildUserPrompt(task, rest) },
  ];
}

export function isAgentTask(value: string): value is AgentTask {
  return (AGENT_TASKS as readonly string[]).includes(value);
}

/** Stable hash input for AGT-PRMPT-001 snapshot tests (optional). */
export function getPromptBundleFingerprint(): string {
  const parts = [
    loadSystemPrompt(),
    ...AGENT_TASKS.map((task) => loadTaskPrompt(task)),
  ];
  return parts.join("\n---\n");
}
