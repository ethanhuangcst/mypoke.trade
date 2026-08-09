import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { verifyPassword } from "@/lib/auth/password";
import { loginBodySchema } from "@/lib/auth/schemas";
import {
  attachSessionCookie,
  createSession,
  toPublicUser,
} from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    const body = loginBodySchema.parse(await request.json());
    const db = getDb();
    const email = body.email.toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    const user = rows[0];
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      return apiError(401, "INVALID_CREDENTIALS", "auth.error.invalid_credentials");
    }
    const { token, expiresAt } = await createSession(user.id);
    const response = NextResponse.json({ user: toPublicUser(user) });
    attachSessionCookie(response, token, expiresAt);
    return response;
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_INPUT", "auth.error.invalid_input");
    }
    console.error("login failed", err);
    return apiError(500, "LOGIN_FAILED", "error.generic", true);
  }
}
