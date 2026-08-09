import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { uiLocaleSchema } from "@/agent/schemas";
import { apiError } from "@/lib/api/errors";
import { getSessionUser } from "@/lib/auth/session";
import { suggestCondition } from "@/lib/agent/client";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const LONG_EDGE = 1024;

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

  const localeParsed = uiLocaleSchema.safeParse(form.get("locale") ?? "zh-CN");
  const locale = localeParsed.success ? localeParsed.data : "zh-CN";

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
  let dataUrl: string;
  try {
    const jpeg = await sharp(bytes)
      .rotate()
      .resize({
        width: LONG_EDGE,
        height: LONG_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();
    dataUrl = `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return apiError(
      422,
      "VISION_FAILED",
      "error.agent.suggest_condition_failed",
      true,
    );
  }

  const agentRes = await suggestCondition({ image_ref: dataUrl, locale });
  if (!agentRes.ok) {
    const status = agentRes.error_code === "VISION_FAILED" ? 422 : 502;
    return apiError(
      status,
      agentRes.error_code,
      agentRes.message_key,
      agentRes.retryable,
    );
  }

  return NextResponse.json({
    ok: true,
    condition_code: agentRes.result.condition_code,
    rationale: agentRes.result.rationale ?? null,
    disclaimer_key: agentRes.result.disclaimer_key,
    confidence: agentRes.result.confidence ?? null,
  });
}
