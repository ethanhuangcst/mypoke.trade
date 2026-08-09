import { describe, expect, it } from "vitest";
import {
  hashPassword,
  isPasswordStrongEnough,
  verifyPassword,
} from "./password";

describe("password helpers", () => {
  it("should_reject_short_passwords", () => {
    expect(isPasswordStrongEnough("short")).toBe(false);
    expect(isPasswordStrongEnough("longenough")).toBe(true);
  });

  it("should_hash_and_verify_password", async () => {
    const hash = await hashPassword("correct-horse");
    expect(hash).not.toContain("correct-horse");
    expect(await verifyPassword("correct-horse", hash)).toBe(true);
    expect(await verifyPassword("wrong-pass", hash)).toBe(false);
  });
});
