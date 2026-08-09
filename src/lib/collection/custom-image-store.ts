import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import sharp from "sharp";

const LONG_EDGE = 1024;
const UPLOAD_ROOT = join(process.cwd(), "public", "uploads", "copies");

/**
 * Persist an uploaded custom card photo for an owned copy.
 * Returns the public URL path (served from /uploads/copies/...).
 */
export async function storeCustomCopyPhoto(
  userId: string,
  bytes: Buffer,
): Promise<string> {
  const dir = join(UPLOAD_ROOT, userId);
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
  return `/uploads/copies/${userId}/${name}`;
}
