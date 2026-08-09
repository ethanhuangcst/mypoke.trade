import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import { patchCopySchema } from "@/lib/collection/schemas";
import {
  CopyConflictError,
  CopyNotFoundError,
  deleteCopy,
  getCopyForUser,
  updateOwnedCopy,
  updatePreviousLeaveReason,
} from "@/lib/collection/service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }
  try {
    const { id } = await params;
    const copy = await getCopyForUser(user.id, id);
    return NextResponse.json({ copy });
  } catch (err) {
    if (err instanceof CopyNotFoundError) {
      return apiError(404, "NOT_FOUND", "error.not_found");
    }
    console.error("[me/copies/:id GET]", err);
    return apiError(500, "GET_FAILED", "error.generic", true);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }
  try {
    const { id } = await params;
    const body = patchCopySchema.parse(await request.json());
    const copy =
      "conditionCode" in body
        ? await updateOwnedCopy(user.id, id, body.conditionCode, {
            customImageUrl: body.customImageUrl,
            valuation: body.valuation,
          })
        : await updatePreviousLeaveReason(
            user.id,
            id,
            body.leaveReasonCode,
            body.leaveNote,
          );
    return NextResponse.json({ copy });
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
    console.error("[me/copies/:id PATCH]", err);
    return apiError(500, "PATCH_FAILED", "error.generic", true);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }
  try {
    const { id } = await params;
    await deleteCopy(user.id, id);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    if (err instanceof CopyNotFoundError) {
      return apiError(404, "NOT_FOUND", "error.not_found");
    }
    console.error("[me/copies/:id DELETE]", err);
    return apiError(500, "DELETE_FAILED", "error.generic", true);
  }
}
