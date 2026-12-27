import { describe, expect, it } from "vitest";
import {
  normalizeTrafficSource,
  parseBrowser,
  parseDeviceType,
  sanitizeGeoLabel,
} from "../../src/utils/analyticsParser.js";
import { isAllowedPublicPath } from "../../src/validators/analyticsValidator.js";

describe("analyticsParser & path validator", () => {
  it("parses coarse device type and browser", () => {
    expect(
      parseDeviceType(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36"
      )
    ).toBe("mobile");
    expect(
      parseDeviceType(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36"
      )
    ).toBe("desktop");
    expect(
      parseBrowser(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Edg/124.0.0.0"
      )
    ).toBe("Edge");
    expect(
      parseBrowser(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"
      )
    ).toBe("Safari");
  });

  it("normalizes traffic sources and sanitizes geo headers", () => {
    expect(normalizeTrafficSource(undefined, "https://l.instagram.com/")).toBe(
      "Instagram"
    );
    expect(normalizeTrafficSource(undefined, "https://www.google.com/")).toBe(
      "Google"
    );
    expect(normalizeTrafficSource(undefined, undefined)).toBe("Direct");
    expect(sanitizeGeoLabel("Ahmedabad%20City")).toBe("Ahmedabad City");
    expect(sanitizeGeoLabel(undefined)).toBe("Unknown");
  });

  it("allows public website paths and blocks private app routes", () => {
    expect(isAllowedPublicPath("/")).toBe(true);
    expect(isAllowedPublicPath("/login")).toBe(true);
    expect(isAllowedPublicPath("/register")).toBe(true);
    expect(isAllowedPublicPath("/admin/dashboard")).toBe(false);
    expect(isAllowedPublicPath("/owner/properties")).toBe(false);
    expect(isAllowedPublicPath("/tenant/bills")).toBe(false);
    expect(isAllowedPublicPath("/api/v1/auth/login")).toBe(false);
  });
});
