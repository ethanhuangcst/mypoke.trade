import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import { storeCustomCopyPhoto } from "@/lib/collection/custom-image-store";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "auth.error.unauthorized");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }

  const file = form.get("image");
  if (file == null || typeof file === "string") {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }
  const blob = file as Blob;
  const reportedSize =
    typeof blob.size === "number" ? blob.size : Number.NaN;
  if (reportedSize === 0) {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }
  if (reportedSize > MAX_UPLOAD_BYTES) {
    return apiError(413, "INVALID_REQUEST", "error.invalid_request");
  }

  let bytes: Buffer;
  try {
    if (typeof blob.arrayBuffer === "function") {
      bytes = Buffer.from(await blob.arrayBuffer());
    } else {
      bytes = Buffer.from(await new Response(blob).arrayBuffer());
    }
  } catch {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }
  if (bytes.length === 0) {
    return apiError(400, "INVALID_REQUEST", "error.invalid_request");
  }

  let url: string;
  try {
    url = await storeCustomCopyPhoto(user.id, bytes);
  } catch (err) {
    console.error("[me/copies/upload-image] store failed", err);
    return apiError(
      422,
      "VISION_FAILED",
      "error.own.uploadFailed",
      true,
    );
  }

  return NextResponse.json({ ok: true, url });
}
