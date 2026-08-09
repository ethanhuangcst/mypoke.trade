import { afterEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import type { NextRequest } from "next/server";

vi.mock("@/lib/auth/session", () => ({
  getSessionUser: vi.fn(async () => ({ id: "user-1", email: "t@example.com" })),
}));

import { POST } from "./route";

async function jpegBytes(): Promise<Buffer> {
  return sharp({
    create: {
      width: 32,
      height: 32,
      channels: 3,
      background: { r: 200, g: 200, b: 220 },
    },
  })
    .jpeg()
    .toBuffer();
}

async function mockRequest(locale = "zh-CN"): Promise<NextRequest> {
  const buf = await jpegBytes();
  const form = new FormData();
  const blob = {
    size: buf.length,
    type: "image/jpeg",
    arrayBuffer: async () =>
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  } as Blob;
  form.set = form.set.bind(form);
  const map = new Map<string, FormDataEntryValue>([
    ["image", blob as unknown as FormDataEntryValue],
    ["locale", locale],
  ]);
  return {
    formData: async () =>
      ({
        get: (key: string) => map.get(key) ?? null,
      }) as FormData,
  } as NextRequest;
}

describe("POST /api/agent/suggest-condition", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.AGENT_BASE_URL;
    delete process.env.AGENT_SERVICE_TOKEN;
  });

  it("should_return_condition_when_agent_ok", async () => {
    process.env.AGENT_BASE_URL = "http://agent.test";
    process.env.AGENT_SERVICE_TOKEN = "test-token";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          task: "suggest_condition",
          result: {
            condition_code: "LP",
            rationale: "Light corner whitening.",
            disclaimer_key: "agent.disclaimer.condition_suggestion",
            confidence: 0.8,
          },
        }),
      ),
    );

    const res = await POST(await mockRequest());
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      condition_code: string;
    };
    expect(body.ok).toBe(true);
    expect(body.condition_code).toBe("LP");
  });

  it("should_map_vision_failed_to_422", async () => {
    process.env.AGENT_BASE_URL = "http://agent.test";
    process.env.AGENT_SERVICE_TOKEN = "test-token";

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: false,
          error_code: "VISION_FAILED",
          retryable: true,
          message_key: "error.agent.suggest_condition_failed",
        }),
      ),
    );

    const res = await POST(await mockRequest());
    expect(res.status).toBe(422);
  });

  it("should_reject_unauthenticated", async () => {
    const { getSessionUser } = await import("@/lib/auth/session");
    vi.mocked(getSessionUser).mockResolvedValueOnce(null);
    const res = await POST(await mockRequest());
    expect(res.status).toBe(401);
  });
});
