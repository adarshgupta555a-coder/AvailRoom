import { describe, expect, it, vi } from "vitest";
import type { IAppVersionRepository } from "../../src/interfaces/appVersion.js";
import { createAppVersionService } from "../../src/services/appVersionService.js";

describe("appVersionService", () => {
  it("returns DB configuration when present", async () => {
    const repo: IAppVersionRepository = {
      findByPlatform: vi.fn().mockResolvedValue({
        platform: "android",
        versionCode: 5,
        versionName: "1.2.0",
        apkUrl: "https://cdn.example.com/app-release.apk",
        minSupportedVersionCode: 3,
        forceUpdate: true,
        notes: "Critical fix",
      }),
      upsert: vi.fn(),
    };

    const service = createAppVersionService({
      appVersionRepo: repo,
      fallbackEnv: {
        appAndroidVersionCode: 1,
        appAndroidVersionName: "1.0.0",
        appAndroidApkUrl: "https://fallback.example.com/app.apk",
        appAndroidMinSupportedVersionCode: 1,
        appAndroidForceUpdate: false,
        appAndroidReleaseNotes: "",
      },
    });

    const result = await service.getVersion("android");
    expect(result).toEqual({
      platform: "android",
      versionCode: 5,
      versionName: "1.2.0",
      apkUrl: "https://cdn.example.com/app-release.apk",
      minSupportedVersionCode: 3,
      forceUpdate: true,
      notes: "Critical fix",
    });
  });

  it("falls back to env configuration when DB row is absent", async () => {
    const repo: IAppVersionRepository = {
      findByPlatform: vi.fn().mockResolvedValue(null),
      upsert: vi.fn(),
    };

    const service = createAppVersionService({
      appVersionRepo: repo,
      fallbackEnv: {
        appAndroidVersionCode: 2,
        appAndroidVersionName: "1.0.1",
        appAndroidApkUrl: "https://availrent.in/app-release.apk",
        appAndroidMinSupportedVersionCode: 1,
        appAndroidForceUpdate: false,
        appAndroidReleaseNotes: "Bug fixes",
      },
    });

    const result = await service.getVersion("android");
    expect(result.versionCode).toBe(2);
    expect(result.apkUrl).toBe("https://availrent.in/app-release.apk");
  });

  it("rejects non-HTTPS apkUrl on upsert", async () => {
    const repo: IAppVersionRepository = {
      findByPlatform: vi.fn(),
      upsert: vi.fn(),
    };

    const service = createAppVersionService({
      appVersionRepo: repo,
      fallbackEnv: {
        appAndroidVersionCode: 1,
        appAndroidVersionName: "1.0.0",
        appAndroidMinSupportedVersionCode: 1,
        appAndroidForceUpdate: false,
        appAndroidReleaseNotes: "",
      },
    });

    await expect(
      service.upsertVersion(
        {
          platform: "android",
          versionCode: 2,
          versionName: "1.0.1",
          apkUrl: "http://insecure.example.com/app.apk",
          minSupportedVersionCode: 1,
          forceUpdate: false,
          notes: "",
        },
        "admin-1"
      )
    ).rejects.toThrow("apkUrl must be a valid HTTPS URL");
  });
});
