import { describe, expect, it } from "vitest";
import {
  customCopyPublicUrl,
  resolveCustomCopyPath,
} from "@/lib/collection/custom-image-paths";

describe("custom-image-paths", () => {
  const userId = "6f1feabd-fd9d-43d3-90ee-a7bdbdd95990";
  const file = "7c806474-1ece-454d-a868-45d007e6eba7.jpg";

  it("should_build_uploads_public_url", () => {
    expect(customCopyPublicUrl(userId, file)).toBe(
      `/uploads/copies/${userId}/${file}`,
    );
  });

  it("should_resolve_safe_path_under_upload_root", () => {
    const path = resolveCustomCopyPath(userId, file);
    expect(path).toBeTruthy();
    const normalized = path!.split("\\").join("/");
    expect(
      normalized.endsWith(`/public/uploads/copies/${userId}/${file}`),
    ).toBe(true);
  });

  it("should_reject_path_traversal_and_bad_names", () => {
    expect(resolveCustomCopyPath("../etc", file)).toBeNull();
    expect(resolveCustomCopyPath(userId, "../x.jpg")).toBeNull();
    expect(resolveCustomCopyPath(userId, "not-a-uuid.jpg")).toBeNull();
  });
});
