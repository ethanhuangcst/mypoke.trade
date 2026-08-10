import { join, resolve, sep } from "node:path";

/** On-disk root for owned-copy custom photos (under Next `public/`). */
export function customCopyUploadRoot(): string {
  return join(process.cwd(), "public", "uploads", "copies");
}

/** Browser path returned after upload (and stored on the copy row). */
export function customCopyPublicUrl(userId: string, fileName: string): string {
  return `/uploads/copies/${userId}/${fileName}`;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FILE_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/i;

/**
 * Resolve a stored upload to an absolute path under the upload root.
 * Returns null on path traversal or unexpected name shapes.
 */
export function resolveCustomCopyPath(
  userId: string,
  fileName: string,
): string | null {
  if (!UUID_RE.test(userId) || !FILE_RE.test(fileName)) return null;
  const root = resolve(customCopyUploadRoot());
  const full = resolve(join(root, userId, fileName));
  const prefix = root.endsWith(sep) ? root : root + sep;
  if (!full.startsWith(prefix)) return null;
  return full;
}
