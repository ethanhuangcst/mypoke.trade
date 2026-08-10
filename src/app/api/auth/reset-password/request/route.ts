import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { resetRequestBodySchema } from "@/lib/auth/schemas";
import { createResetToken, findUserByEmail } from "@/lib/auth/reset";
import { sendEmail } from "@/lib/email/client";
import { buildResetEmail, buildResetUrl } from "@/lib/email/templates/reset-password";
import type { UiLocale } from "@/agent/types";

const UI_LOCALES = new Set(["zh-CN", "ja", "en"]);

function appUrl(): string {
  return (
    process.env.APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://127.0.0.1:3000")
  );
}

export async function POST(request: Request) {
  try {
    const body = resetRequestBodySchema.parse(await request.json());
    const url = new URL(request.url);
    const localeParam = url.searchParams.get("locale");
    const locale: UiLocale = UI_LOCALES.has(localeParam ?? "")
      ? (localeParam as UiLocale)
      : "en";

    // Always 200 — never reveal whether the email exists (no enumeration).
    const userId = await findUserByEmail(body.email);
    if (userId) {
      const token = await createResetToken(userId);
      if (token) {
        const resetUrl = buildResetUrl({
          appUrl: appUrl(),
          locale,
          token,
        });
        const content = buildResetEmail({ locale, resetUrl });
        // Send failures are logged but do not change the response (no enumeration).
        const sent = await sendEmail({
          to: body.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
        });
        // Local/dev fallback: when Resend rejects (e.g. sandbox only allows the
        // account owner's inbox), print the link so the flow remains testable.
        if (!sent && process.env.NODE_ENV !== "production") {
          console.warn(
            "[reset-password] email not sent; reset URL for local testing:",
            resetUrl,
          );
        }
      }
    }

    return NextResponse.json({ ok: true, message_key: "auth.resetRequested" });
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_INPUT", "auth.error.invalid_input");
    }
    console.error("[reset-password request]", err);
    // Still 200 to avoid enumeration on internal errors? No — a 500 here does
    // not reveal account existence, so it is safe and more honest.
    return apiError(500, "RESET_FAILED", "error.generic", true);
  }
}
