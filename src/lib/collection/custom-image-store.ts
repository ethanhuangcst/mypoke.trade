import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import sharp from "sharp";
import {
  customCopyPublicUrl,
  customCopyUploadRoot,
} from "./custom-image-paths";

const LONG_EDGE = 1024;

/**
 * Persist an uploaded custom card photo for an owned copy.
 * Returns the public URL path (served via rewrite → /api/uploads/...).
 */
export async function storeCustomCopyPhoto(
  userId: string,
  bytes: Buffer,
): Promise<string> {
  const dir = join(customCopyUploadRoot(), userId);
  await mkdir(dir, { recursive: true });
  const jpeg = await sharp(bytes)
    .rotate()
    .resize({
      width: LONG_EDGE,
      height: LONG_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();
  const name = `${randomUUID()}.jpg`;
  await writeFile(join(dir, name), jpeg);
  return customCopyPublicUrl(userId, name);
}
