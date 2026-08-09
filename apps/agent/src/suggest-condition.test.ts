import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { runSuggestCondition } from "./suggest-condition";
import type { GradingExemplar } from "./grading-exemplars";

async function tinyJpegDataUrl(): Promise<string> {
  const buf = await sharp({
    create: {
      width: 16,
      height: 16,
      channels: 3,
      background: { r: 240, g: 240, b: 255 },
    },
  })
    .jpeg()
    .toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

const okPayload = JSON.stringify({
  condition_code: "LP",
  rationale: "Light whitening on top-left corner.",
  disclaimer_key: "agent.disclaimer.condition_suggestion",
  confidence: 0.78,
});

describe("runSuggestCondition", () => {
  it("should_return_valid_condition_code_when_vl_ok", async () => {
    const image_ref = await tinyJpegDataUrl();
    const result = await runSuggestCondition(
      { image_ref },
      { exemplars: [], chatComplete: async () => okPayload },
    );
    expect(result.condition_code).toBe("LP");
    expect(result.disclaimer_key).toBe("agent.disclaimer.condition_suggestion");
    expect(result.rationale).toContain("whitening");
  });

  it("should_throw_VISION_FAILED_when_llm_unparseable", async () => {
    const image_ref = await tinyJpegDataUrl();
    await expect(
      runSuggestCondition(
        { image_ref },
        { exemplars: [], chatComplete: async () => "not json" },
      ),
    ).rejects.toMatchObject({ message: "VISION_FAILED" });
  });

  it("should_reject_unknown_condition_code", async () => {
    const image_ref = await tinyJpegDataUrl();
    await expect(
      runSuggestCondition(
        { image_ref },
        {
          exemplars: [],
          chatComplete: async () =>
            JSON.stringify({
              condition_code: "PSA10",
              disclaimer_key: "agent.disclaimer.condition_suggestion",
            }),
        },
      ),
    ).rejects.toThrow();
  });

  it("should_inject_exemplar_turns_as_few_shot_messages", async () => {
    const image_ref = await tinyJpegDataUrl();
    const exemplars: GradingExemplar[] = [
      {
        grade: "NM",
        file: "NM-1.jpg",
        dataUrl: await tinyJpegDataUrl(),
        note: "Clean front, sharp corners.",
      },
      {
        grade: "DMG",
        file: "DMG-1.jpg",
        dataUrl: await tinyJpegDataUrl(),
        note: "Deep crease, layer separation.",
      },
    ];
    let captured: { messages: unknown[] } | undefined;
    await runSuggestCondition(
      { image_ref },
      {
        exemplars,
        chatComplete: async ({ messages }) => {
          captured = { messages };
          return okPayload;
        },
      },
    );
    expect(captured).toBeDefined();
    const msgs = captured!.messages as Array<{ role: string; content: unknown }>;
    // system + 2 exemplar pairs (user/assistant) + final user = 1 + 4 + 1 = 6
    expect(msgs.length).toBe(6);
    expect(msgs[0]!.role).toBe("system");
    // First exemplar user turn carries an image content array
    const firstExUser = msgs[1] as {
      role: string;
      content: Array<{ type: string }>;
    };
    expect(firstExUser.role).toBe("user");
    expect(firstExUser.content.some((p) => p.type === "image_url")).toBe(true);
    // Assistant exemplar turn echoes the grade
    const firstExAssistant = msgs[2] as { role: string; content: string };
    expect(firstExAssistant.role).toBe("assistant");
    expect(firstExAssistant.content).toContain("NM");
    // Final user turn carries an image
    const finalUser = msgs[5] as {
      role: string;
      content: Array<{ type: string }>;
    };
    expect(finalUser.role).toBe("user");
    expect(finalUser.content.some((p) => p.type === "image_url")).toBe(true);
  });

  it("should_degrade_to_text_only_when_no_exemplars", async () => {
    const image_ref = await tinyJpegDataUrl();
    let captured: { messages: unknown[] } | undefined;
    await runSuggestCondition(
      { image_ref },
      {
        exemplars: [],
        chatComplete: async ({ messages }) => {
          captured = { messages };
          return okPayload;
        },
      },
    );
    const msgs = captured!.messages as Array<{ role: string }>;
    // system + final user only (no exemplar turns)
    expect(msgs.length).toBe(2);
    expect(msgs[0]!.role).toBe("system");
    expect(msgs[1]!.role).toBe("user");
  });
});
