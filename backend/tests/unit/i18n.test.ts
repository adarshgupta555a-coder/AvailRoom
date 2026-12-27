import { describe, expect, it } from "vitest";
import {
  normalizeLang,
  renderNotificationTemplate,
  translateError,
} from "../../src/i18n/index.js";

describe("i18n helper", () => {
  it("normalizes Accept-Language header values to en | hi | gu", () => {
    expect(normalizeLang(undefined)).toBe("en");
    expect(normalizeLang("hi-IN,hi;q=0.9,en;q=0.8")).toBe("hi");
    expect(normalizeLang("gu-IN")).toBe("gu");
    expect(normalizeLang("fr-FR,de;q=0.8")).toBe("en");
  });

  it("translates known error keys into en, hi, gu", () => {
    expect(translateError("en", "tokenExpired")).toBe("Token expired");
    expect(translateError("hi", "tokenExpired")).toContain("टोकन");
    expect(translateError("gu", "tokenExpired")).toContain("ટોકન");
  });

  it("renders localized FCM notification templates with interpolation", () => {
    const hi = renderNotificationTemplate("hi", "PAYMENT_RECEIVED", {
      amount: "₹8,500",
      method: "UPI",
      invoiceNumber: "INV-101",
      roomNumber: "102",
    });
    expect(hi?.title).toContain("₹8,500");
    expect(hi?.body).toContain("102");

    const gu = renderNotificationTemplate("gu", "INVOICE_ISSUED", {
      period: "Dec 2026",
      invoiceNumber: "INV-102",
      roomNumber: "201",
      amount: "₹9,000",
      dueDate: "2026-12-05",
    });
    expect(gu?.title).toContain("Dec 2026");
    expect(gu?.body).toContain("201");
  });
});
