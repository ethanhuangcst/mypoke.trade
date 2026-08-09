import sharp from "sharp";
import {
  AVATAR_PIXEL_SIZE,
  AVATAR_WEBP_EFFORT,
  AVATAR_WEBP_QUALITY,
  MAX_AVATAR_BYTES,
} from "./constants";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export function avatarPublicUrl(userId: string): string {
  return `/api/auth/avatar/${userId}`;
}

export type ProcessedAvatar = {
  data: Buffer;
  contentType: "image/webp";
};

/** Minimal upload shape (DOM File / node:buffer File / Blob). */
export type AvatarUpload = {
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
};

/** Validate, resize (cover 192), encode WebP. Does not touch the filesystem. */
export async function processAvatarUpload(
  file: AvatarUpload,
): Promise<ProcessedAvatar> {
  if (!ALLOWED.has(file.type)) {
    throw new Error("INVALID_AVATAR_TYPE");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("AVATAR_TOO_LARGE");
  }
  const input = Buffer.from(await file.arrayBuffer());
  try {
    const data = await sharp(input, { animated: false })
      .rotate()
      .resize(AVATAR_PIXEL_SIZE, AVATAR_PIXEL_SIZE, {
        fit: "cover",
        position: "centre",
      })
      .webp({ quality: AVATAR_WEBP_QUALITY, effort: AVATAR_WEBP_EFFORT })
      .toBuffer();
    return { data, contentType: "image/webp" };
  } catch {
    throw new Error("INVALID_AVATAR_TYPE");
  }
}
