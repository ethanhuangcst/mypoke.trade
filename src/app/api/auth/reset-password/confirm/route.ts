import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { resetConfirmBodySchema } from "@/lib/auth/schemas";
import { consumeResetToken, resetPassword } from "@/lib/auth/reset";

export async function POST(request: Request) {
  try {
    const body = resetConfirmBodySchema.parse(await request.json());
    const consumed = await consumeResetToken(body.token);
    if (!consumed) {
      return apiError(400, "RESET_INVALID", "auth.resetInvalid");
    }
    const ok = await resetPassword(consumed.userId, body.password);
    if (!ok) {
      return apiError(400, "RESET_INVALID", "auth.resetInvalid");
    }
    return NextResponse.json({ ok: true, message_key: "auth.resetDone" });
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_INPUT", "auth.error.invalid_input");
    }
    console.error("[reset-password confirm]", err);
    return apiError(500, "RESET_FAILED", "error.generic", true);
  }
}
