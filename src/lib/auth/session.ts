import { createHash, randomBytes } from "crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { sessions, users, type UserRow } from "@/lib/db/schema";
import { SESSION_COOKIE, SESSION_TTL_MS } from "./constants";
import type { PublicUser } from "./types";

export type { PublicUser } from "./types";

export type PublicUserSource = Pick<
  UserRow,
  "id" | "email" | "displayName" | "avatarUrl" | "experienceLevel"
>;

export function toPublicUser(user: PublicUserSource): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    experienceLevel: user.experienceLevel,
  };
}

export function hashSessionToken(token: string): string {
  const pepper = process.env.SESSION_SECRET ?? "";
  return createHash("sha256").update(`${pepper}:${token}`).digest("hex");
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}

export async function createSession(userId: string): Promise<{
  token: string;
  expiresAt: Date;
}> {
  const db = getDb();
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({
    userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
  });
  return { token, expiresAt };
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date,
) {
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(new Date(0)),
    maxAge: 0,
  });
}

export async function destroySession(token: string | undefined | null) {
  if (!token) return;
  const db = getDb();
  await db
    .delete(sessions)
    .where(eq(sessions.tokenHash, hashSessionToken(token)));
}

export async function resolveSessionUser(
  token: string | undefined | null,
): Promise<PublicUser | null> {
  if (!token) return null;
  const db = getDb();
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      experienceLevel: users.experienceLevel,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);
  const row = rows[0];
  return row ? toPublicUser(row) : null;
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  return resolveSessionUser(jar.get(SESSION_COOKIE)?.value);
}
