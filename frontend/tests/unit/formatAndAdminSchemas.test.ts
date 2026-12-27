import { describe, expect, it } from "vitest";
import { assignSubscriptionFormSchema } from "@/features/admin/schemas/assignSubscriptionSchema";
import { formatInr } from "@/lib/utils/currency";
import { formatDateIST } from "@/lib/utils/date";

describe("format utilities & assignSubscriptionFormSchema", () => {
  it("formats INR currency and IST DD/MM/YYYY dates", () => {
    expect(formatInr("12000.5")).toBe("₹12,000.50");
    expect(formatInr(null)).toBe("—");
    expect(formatDateIST("2026-12-20T00:00:00.000Z")).toBe("20/12/2026");
    expect(formatDateIST(null)).toBe("—");
  });

  it("validates planId UUID and end date after start date", () => {
    const valid = assignSubscriptionFormSchema.safeParse({
      planId: "00000000-0000-4000-8000-000000000001",
      state: "ACTIVE",
      startsAt: "2026-12-01",
      endsAt: "2027-01-01",
    });
    expect(valid.success).toBe(true);

    const invalidDateOrder = assignSubscriptionFormSchema.safeParse({
      planId: "00000000-0000-4000-8000-000000000001",
      state: "TRIAL",
      startsAt: "2026-12-10",
      endsAt: "2026-12-05",
    });
    expect(invalidDateOrder.success).toBe(false);
  });
});
