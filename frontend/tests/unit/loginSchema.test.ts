import { describe, expect, it } from "vitest";
import { loginFormSchema } from "@/features/auth/schemas/loginSchema";

describe("loginFormSchema", () => {
  it("accepts and trims valid email or mobile identifier with password", () => {
    const parsed = loginFormSchema.parse({
      identifier: "  admin@availrent.local  ",
      password: "Password123!",
    });

    expect(parsed).toEqual({
      identifier: "admin@availrent.local",
      password: "Password123!",
    });
  });

  it("rejects blank identifier or empty password", () => {
    const result = loginFormSchema.safeParse({
      identifier: "   ",
      password: "",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain("identifier");
      expect(paths).toContain("password");
    }
  });
});
