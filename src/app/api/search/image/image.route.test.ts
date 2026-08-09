import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import sharp from "sharp";

vi.mock("@/lib/agent/client", () => ({
  imageSearch: vi.fn(),
}));

import { imageSearch } from "@/lib/agent/client";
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
  // Pass a Blob-like with arrayBuffer for jsdom FormData quirks.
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

describe("POST /api/search/image", () => {
  beforeEach(() => {
    vi.mocked(imageSearch).mockReset();
  });

  it("should_return_candidates_when_agent_ok", async () => {
    vi.mocked(imageSearch).mockResolvedValue({
      ok: true,
      task: "image_search",
      result: {
        candidates: [
          {
            id: "ja.SV4a-079",
            name: "ネイティオ",
            localId: "079",
            set: "SV4a",
            score: 0.9,
          },
        ],
        clues: {
          name: "ネイティオ",
          localId: "079",
          printLanguage: "ja",
          confidence: 0.9,
        },
      },
    });

    const res = await POST(await mockRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.candidates[0].id).toBe("ja.SV4a-079");
    expect(imageSearch).toHaveBeenCalled();
  });

  it("should_map_vision_failed", async () => {
    vi.mocked(imageSearch).mockResolvedValue({
      ok: false,
      error_code: "VISION_FAILED",
      retryable: true,
      message_key: "error.agent.image_search_failed",
    });
    const res = await POST(await mockRequest());
    expect(res.status).toBe(422);
  });
});
