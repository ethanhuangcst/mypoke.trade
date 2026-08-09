import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import { badgesQuerySchema } from "@/lib/collection/schemas";
import { getRelationshipBadges } from "@/lib/collection/service";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }
  try {
    const url = new URL(request.url);
    const query = badgesQuerySchema.parse({
      ids: url.searchParams.get("ids") ?? "",
    });
    const badges = await getRelationshipBadges(user.id, query.ids);
    return NextResponse.json({ badges });
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_QUERY", "error.invalid_request");
    }
    console.error("[me/badges GET]", err);
    return apiError(500, "BADGES_FAILED", "error.generic", true);
  }
}
