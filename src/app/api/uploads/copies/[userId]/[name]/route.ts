import { readFile } from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import { resolveCustomCopyPath } from "@/lib/collection/custom-image-paths";

type RouteParams = { params: Promise<{ userId: string; name: string }> };

/**
 * Serve runtime-uploaded copy photos.
 * Next standalone does not expose files written to `public/` after boot (404),
 * so browser `/uploads/copies/...` is rewritten here.
 */
export async function GET(_request: NextRequest, { params }: RouteParams) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }

  const { userId, name } = await params;
  if (userId !== user.id) {
    return apiError(403, "FORBIDDEN", "auth.error.unauthorized");
  }

  const fullPath = resolveCustomCopyPath(userId, name);
  if (!fullPath) {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }

  let bytes: Buffer;
  try {
    bytes = await readFile(fullPath);
  } catch {
    return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
