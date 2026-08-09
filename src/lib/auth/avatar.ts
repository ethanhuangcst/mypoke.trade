import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { AVATAR_DIR, MAX_AVATAR_BYTES } from "./constants";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function saveAvatarFile(
  userId: string,
  file: File,
): Promise<string> {
  if (!ALLOWED.has(file.type)) {
    throw new Error("INVALID_AVATAR_TYPE");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("AVATAR_TOO_LARGE");
  }
  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : file.type === "image/gif"
          ? "gif"
          : "jpg";
  const dir = path.join(process.cwd(), AVATAR_DIR);
  await mkdir(dir, { recursive: true });
  const filename = `${userId}.${ext}`;
  const abs = path.join(dir, filename);
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(abs, buf);
  return `/api/auth/avatar/${filename}`;
}
