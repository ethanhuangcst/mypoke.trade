/** @vitest-environment node */
import { File } from "node:buffer";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { processAvatarUpload } from "./avatar";
import { AVATAR_PIXEL_SIZE, MAX_AVATAR_BYTES } from "./constants";

async function pngFile(
  width: number,
  height: number,
  name = "avatar.png",
): Promise<File> {
  const buf = await sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 40, g: 120, b: 200 },
    },
  })
    .png()
    .toBuffer();
  return new File([buf], name, { type: "image/png" });
}

describe("processAvatarUpload", () => {
  it("should_emit_192_webp_when_valid_png", async () => {
    const file = await pngFile(800, 600);
    const out = await processAvatarUpload(file);
    expect(out.contentType).toBe("image/webp");
    const meta = await sharp(out.data).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(AVATAR_PIXEL_SIZE);
    expect(meta.height).toBe(AVATAR_PIXEL_SIZE);
    expect(out.data.byteLength).toBeLessThan(file.size);
  });

  it("should_reject_when_mime_unsupported", async () => {
    const file = new File([Buffer.from("not-an-image")], "x.txt", {
      type: "text/plain",
    });
    await expect(processAvatarUpload(file)).rejects.toThrow(
      "INVALID_AVATAR_TYPE",
    );
  });

  it("should_reject_when_upload_over_max_bytes", async () => {
    const huge = Buffer.alloc(MAX_AVATAR_BYTES + 1, 1);
    const file = new File([huge], "huge.jpg", { type: "image/jpeg" });
    await expect(processAvatarUpload(file)).rejects.toThrow("AVATAR_TOO_LARGE");
  });
});
