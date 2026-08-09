import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import { leaveReasonBodySchema } from "@/lib/collection/schemas";
import {
  CopyConflictError,
  CopyNotFoundError,
  upsertPreviousFromOwned,
} from "@/lib/collection/service";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }
  try {
    const { id } = await params;
    const body = leaveReasonBodySchema.parse(await request.json());
    const copy = await upsertPreviousFromOwned(
      user.id,
      id,
      body.leaveReasonCode,
      body.leaveNote,
    );
    return NextResponse.json({ copy }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_BODY", "error.invalid_request");
    }
    if (err instanceof CopyNotFoundError) {
      return apiError(404, "NOT_FOUND", "error.not_found");
    }
    if (err instanceof CopyConflictError) {
      return apiError(409, "CONFLICT", "error.invalid_request");
    }
    if (err instanceof Error && err.message === "LEAVE_NOTE_REQUIRED") {
      return apiError(400, "LEAVE_NOTE_REQUIRED", "previous.error.noteRequired");
    }
    console.error("[me/copies/:id/no-longer-owned]", err);
    return apiError(500, "TRANSITION_FAILED", "error.generic", true);
  }
}
