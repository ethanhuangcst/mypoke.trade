import { describe, expect, it } from "vitest";
import { loginBodySchema, registerBodySchema } from "./schemas";

describe("auth schemas", () => {
  it("should_accept_valid_registration", () => {
    const parsed = registerBodySchema.parse({
      displayName: "Ash",
      email: "ash@example.com",
      password: "pikachu12",
      experienceLevel: "novice",
    });
    expect(parsed.email).toBe("ash@example.com");
  });

  it("should_reject_invalid_email_on_register", () => {
    const result = registerBodySchema.safeParse({
      displayName: "Ash",
      email: "not-an-email",
      password: "pikachu12",
    });
    expect(result.success).toBe(false);
  });

  it("should_reject_short_password_on_register", () => {
    const result = registerBodySchema.safeParse({
      displayName: "Ash",
      email: "ash@example.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("should_accept_login_body", () => {
    expect(
      loginBodySchema.parse({
        email: "ash@example.com",
        password: "x",
      }).email,
    ).toBe("ash@example.com");
  });
});
