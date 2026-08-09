import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { AVATAR_DIR } from "@/lib/auth/constants";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

type Params = { params: Promise<{ filename: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { filename } = await params;
  if (!/^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$/i.test(filename)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const abs = path.join(process.cwd(), AVATAR_DIR, filename);
  try {
    const buf = await readFile(abs);
    const ext = path.extname(filename).toLowerCase();
    return new NextResponse(buf, {
      headers: {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
