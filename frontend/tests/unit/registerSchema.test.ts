import { describe, expect, it } from "vitest";
import { registerFormSchema } from "@/features/auth/schemas/registerSchema";

describe("registerFormSchema", () => {
  it("accepts valid owner registration fields with optional empty email", () => {
    const parsed = registerFormSchema.parse({
      name: "  Ramesh Patel  ",
      mobile_no: "+919876543210",
      email: "",
      password: "Password123!",
    });

    expect(parsed).toEqual({
      name: "Ramesh Patel",
      mobile_no: "+919876543210",
      email: "",
      password: "Password123!",
    });
  });

  it("rejects invalid mobile number, email, or short password", () => {
    const result = registerFormSchema.safeParse({
      name: "R",
      mobile_no: "12345",
      email: "bad-email",
      password: "short",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain("name");
      expect(paths).toContain("mobile_no");
      expect(paths).toContain("email");
      expect(paths).toContain("password");
    }
  });
});
