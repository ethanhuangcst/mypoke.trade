import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import {
  createCopySchema,
  listCopiesQuerySchema,
} from "@/lib/collection/schemas";
import {
  createOwnedCopy,
  createPreviouslyOwnedCopy,
  createWantedCopy,
  listCopiesByStatus,
  PreviousAlreadyExistsError,
  WantAlreadyExistsError,
} from "@/lib/collection/service";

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

    const result = await listCopiesByStatus(user.id, query.status, {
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
    const body = createCopySchema.parse(json);
    let copy;
    if (body.status === "owned") {
      copy = await createOwnedCopy(user.id, body);
    } else if (body.status === "wanted") {
      copy = await createWantedCopy(user.id, body);
    } else {
      copy = await createPreviouslyOwnedCopy(user.id, body);
    }
    return NextResponse.json({ copy }, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return apiError(400, "INVALID_BODY", "error.invalid_request");
    }
    if (err instanceof WantAlreadyExistsError) {
      return apiError(409, "WANT_EXISTS", "want.error.alreadyExists");
    }
    if (err instanceof PreviousAlreadyExistsError) {
      return apiError(409, "PREVIOUS_EXISTS", "previous.error.alreadyExists");
    }
    if (err instanceof Error && err.message === "LEAVE_NOTE_REQUIRED") {
      return apiError(400, "LEAVE_NOTE_REQUIRED", "previous.error.noteRequired");
    }
    console.error("[me/copies POST]", err);
    return apiError(500, "CREATE_FAILED", "error.generic", true);
  }
}
