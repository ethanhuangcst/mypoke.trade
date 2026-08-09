import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import {
  createOwnedCopySchema,
  listCopiesQuerySchema,
} from "@/lib/collection/schemas";
import { createOwnedCopy, listOwnedCopies } from "@/lib/collection/service";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }

  try {
    const url = new URL(request.url);
    const query = listCopiesQuerySchema.parse({
      status: url.searchParams.get("status") ?? "owned",
      set: url.searchParams.get("set") ?? undefined,
      rarity: url.searchParams.get("rarity") ?? undefined,
      printLang: url.searchParams.get("printLang") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });

    if (query.status !== "owned") {
      return apiError(400, "UNSUPPORTED_STATUS", "error.invalid_request");
    }

    const result = await listOwnedCopies(user.id, {
      set: query.set,
      rarity: query.rarity,
      printLang: query.printLang,
      page: query.page,
      pageSize: query.pageSize,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_QUERY", "error.invalid_request");
    }
    console.error("[me/copies GET]", err);
    return apiError(500, "LIST_FAILED", "error.generic", true);
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }

  try {
    const json = (await request.json()) as unknown;
    const body = createOwnedCopySchema.parse(json);
    const copy = await createOwnedCopy(user.id, body);
    return NextResponse.json({ copy }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_BODY", "error.invalid_request");
    }
    console.error("[me/copies POST]", err);
    return apiError(500, "CREATE_FAILED", "error.generic", true);
  }
}
