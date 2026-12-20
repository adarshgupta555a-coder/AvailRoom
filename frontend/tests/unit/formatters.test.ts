import { describe, expect, it } from "vitest";
import { formatInr } from "@/lib/utils/currency";
import { formatDateIST, formatDateTimeIST } from "@/lib/utils/date";

describe("currency and IST date formatters", () => {
  it("formats INR values with Indian grouping", () => {
    expect(formatInr("125000.5")).toBe("₹1,25,000.50");
    expect(formatInr(999)).toBe("₹999.00");
    expect(formatInr(null)).toBe("—");
  });

  it("formats UTC ISO timestamps in DD/MM/YYYY Asia/Kolkata", () => {
    // 2026-12-16T19:00:00.000Z is 2026-12-17 00:30 IST
    expect(formatDateIST("2026-12-16T19:00:00.000Z")).toBe("17/12/2026");
    expect(formatDateTimeIST("2026-12-16T19:00:00.000Z")).toContain(
      "17/12/2026"
    );
    expect(formatDateIST(null)).toBe("—");
  });
});
