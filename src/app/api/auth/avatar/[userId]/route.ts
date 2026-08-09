import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

type Params = { params: Promise<{ userId: string }> };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGACY_FILE_RE =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|jpeg|png|webp|gif)$/i;

function parseUserId(raw: string): string | null {
  if (UUID_RE.test(raw)) return raw;
  const m = LEGACY_FILE_RE.exec(raw);
  return m?.[1] ?? null;
}

export async function GET(_request: Request, { params }: Params) {
  const { userId: raw } = await params;
  const userId = parseUserId(raw);
  if (!userId) {
    return new NextResponse("Not found", { status: 404 });
  }

  const db = getDb();
  const rows = await db
    .select({
      avatarData: users.avatarData,
      avatarContentType: users.avatarContentType,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const data = rows[0]?.avatarData;
  if (!data) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": rows[0]?.avatarContentType ?? "image/webp",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
