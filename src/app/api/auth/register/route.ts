import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { avatarPublicUrl, processAvatarUpload } from "@/lib/auth/avatar";
import { hashPassword, isPasswordStrongEnough } from "@/lib/auth/password";
import { experienceLevelSchema, registerBodySchema } from "@/lib/auth/schemas";
import {
  attachSessionCookie,
  createSession,
  toPublicUser,
} from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

async function parseRegisterInput(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const experienceRaw = form.get("experienceLevel");
    const experienceLevel =
      typeof experienceRaw === "string" && experienceRaw.length > 0
        ? experienceLevelSchema.parse(experienceRaw)
        : null;
    const body = registerBodySchema.parse({
      displayName: String(form.get("displayName") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      experienceLevel,
    });
    const avatar = form.get("avatar");
    return {
      body,
      avatar: avatar instanceof File && avatar.size > 0 ? avatar : null,
    };
  }
  const json = (await request.json()) as unknown;
  return { body: registerBodySchema.parse(json), avatar: null as File | null };
}

export async function POST(request: Request) {
  try {
    const { body, avatar } = await parseRegisterInput(request);
    if (!isPasswordStrongEnough(body.password)) {
      return apiError(400, "WEAK_PASSWORD", "auth.error.weak_password");
    }

    const db = getDb();
    const email = body.email.toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing[0]) {
      return apiError(409, "EMAIL_TAKEN", "auth.error.email_taken");
    }

    const passwordHash = await hashPassword(body.password);
    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        displayName: body.displayName,
        experienceLevel: body.experienceLevel ?? null,
      })
      .returning();

    if (!created) {
      return apiError(500, "REGISTER_FAILED", "error.generic", true);
    }

    let avatarUrl: string | null = created.avatarUrl;
    if (avatar) {
      try {
        const processed = await processAvatarUpload(avatar);
        avatarUrl = avatarPublicUrl(created.id);
        const [updated] = await db
          .update(users)
          .set({
            avatarUrl,
            avatarData: processed.data,
            avatarContentType: processed.contentType,
            updatedAt: new Date(),
          })
          .where(eq(users.id, created.id))
          .returning({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            avatarUrl: users.avatarUrl,
            experienceLevel: users.experienceLevel,
          });
        if (updated) {
          Object.assign(created, updated);
        }
      } catch (err) {
        const code = err instanceof Error ? err.message : "";
        if (code === "INVALID_AVATAR_TYPE") {
          return apiError(400, "INVALID_AVATAR", "auth.error.invalid_avatar");
        }
        if (code === "AVATAR_TOO_LARGE") {
          return apiError(400, "AVATAR_TOO_LARGE", "auth.error.avatar_too_large");
        }
        throw err;
      }
    }

    const { token, expiresAt } = await createSession(created.id);
    const response = NextResponse.json(
      { user: toPublicUser({ ...created, avatarUrl }) },
      { status: 201 },
    );
    attachSessionCookie(response, token, expiresAt);
    return response;
  } catch (err) {
    if (err instanceof ZodError) {
      const emailIssue = err.issues.some((i) => i.path.includes("email"));
      if (emailIssue) {
        return apiError(400, "INVALID_EMAIL", "auth.error.invalid_email");
      }
      return apiError(400, "INVALID_INPUT", "auth.error.invalid_input");
    }
    console.error("register failed", err);
    return apiError(500, "REGISTER_FAILED", "error.generic", true);
  }
}
