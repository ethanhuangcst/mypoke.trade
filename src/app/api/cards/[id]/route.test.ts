import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// `after()` from next/server only works inside a real Next request scope.
// In unit tests, run the scheduled callback immediately so we can assert it
// was registered, and keep NextRequest/NextResponse from the real module.
vi.mock("next/server", async (importOriginal) => {
  const orig = (await importOriginal()) as typeof import("next/server");
  return {
    ...orig,
    after: (cb: () => unknown) => {
      void cb();
    },
  };
});

vi.mock("@/lib/tcgdex/client", () => ({
  getCard: vi.fn(async (id: string) => ({ id, name: "Charizard" })),
}));

const prefetchMock = vi.fn(async (_input: unknown) => undefined);
vi.mock("@/lib/rag/client", () => ({
  pokeRagPrefetch: (input: unknown) => prefetchMock(input),
}));

import { GET } from "./route";
import { getCard } from "@/lib/tcgdex/client";

function makeRequest(url: string): NextRequest {
  return new NextRequest(new URL(url));
}

type RouteParams = { params: Promise<{ id: string }> };

function makeContext(id: string): RouteParams {
  return { params: Promise.resolve({ id }) };
}

describe("GET /api/cards/:id (M10 prefetch)", () => {
  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.RAG_SERVICE_TOKEN;
  });

  it("should_return_card_without_awaiting_prefetch", async () => {
    process.env.RAG_SERVICE_TOKEN = "test-token";
    const res = await GET(
      makeRequest("http://127.0.0.1/api/cards/base1-4?lang=zh-CN") as never,
      makeContext("base1-4") as never,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { id: string };
    expect(body.id).toBe("base1-4");
    expect(getCard).toHaveBeenCalledWith("base1-4");
  });

  it("should_schedule_prefetch_with_card_id_and_locale", async () => {
    process.env.RAG_SERVICE_TOKEN = "test-token";
    await GET(
      makeRequest("http://127.0.0.1/api/cards/base1-4?lang=zh-CN") as never,
      makeContext("base1-4") as never,
    );
    expect(prefetchMock).toHaveBeenCalledTimes(1);
    expect(prefetchMock).toHaveBeenCalledWith({
      tcgdexCardId: "base1-4",
      uiLocale: "zh-CN",
    });
  });

  it("should_ignore_unknown_locale_and_pass_undefined", async () => {
    process.env.RAG_SERVICE_TOKEN = "test-token";
    await GET(
      makeRequest("http://127.0.0.1/api/cards/base1-4?lang=fr") as never,
      makeContext("base1-4") as never,
    );
    expect(prefetchMock).toHaveBeenCalledWith({
      tcgdexCardId: "base1-4",
      uiLocale: undefined,
    });
  });

  it("should_return_404_when_card_missing", async () => {
    vi.mocked(getCard).mockRejectedValueOnce(
      Object.assign(new Error("not found"), { status: 404 }),
    );
    const res = await GET(
      makeRequest("http://127.0.0.1/api/cards/missing-1") as never,
      makeContext("missing-1") as never,
    );
    expect(res.status).toBe(404);
  });
});
