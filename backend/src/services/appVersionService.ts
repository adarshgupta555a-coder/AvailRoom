import { badRequest, notFound } from "../errors/appError.js";
import type {
  AppPlatform,
  AppVersionData,
  IAppVersionRepository,
  IAppVersionService,
  UpsertAppVersionInput,
} from "../interfaces/appVersion.js";
import type { IAuditService } from "../interfaces/audit.js";
import { isValidHttpsUrl } from "../validators/appVersionValidator.js";

export interface AppVersionFallbackEnv {
  appAndroidVersionCode: number;
  appAndroidVersionName: string;
  appAndroidApkUrl?: string | undefined;
  appAndroidMinSupportedVersionCode: number;
  appAndroidForceUpdate: boolean;
  appAndroidReleaseNotes: string;
}

export interface AppVersionServiceDeps {
  appVersionRepo: IAppVersionRepository;
  fallbackEnv: AppVersionFallbackEnv;
  auditService?: IAuditService | undefined;
}

/**
 * Service managing OTA app version configuration (DB-backed with env fallback).
 */
export const createAppVersionService = (
  deps: AppVersionServiceDeps
): IAppVersionService => ({
  async getVersion(platform: AppPlatform): Promise<AppVersionData> {
    const dbConfig = await deps.appVersionRepo.findByPlatform(platform);
    if (dbConfig) {
      if (!isValidHttpsUrl(dbConfig.apkUrl)) {
        throw badRequest("Configured apkUrl must be a valid HTTPS URL");
      }
      return dbConfig;
    }

    const envUrl = deps.fallbackEnv.appAndroidApkUrl?.trim();
    if (!envUrl || !isValidHttpsUrl(envUrl)) {
      throw notFound("App version configuration not found");
    }

    return {
      platform,
      versionCode: deps.fallbackEnv.appAndroidVersionCode,
      versionName: deps.fallbackEnv.appAndroidVersionName,
      apkUrl: envUrl,
      minSupportedVersionCode: deps.fallbackEnv.appAndroidMinSupportedVersionCode,
      forceUpdate: deps.fallbackEnv.appAndroidForceUpdate,
      notes: deps.fallbackEnv.appAndroidReleaseNotes,
    };
  },

  async upsertVersion(
    input: UpsertAppVersionInput,
    adminUserId: string
  ): Promise<AppVersionData> {
    if (!isValidHttpsUrl(input.apkUrl)) {
      throw badRequest("apkUrl must be a valid HTTPS URL");
    }
    if (input.minSupportedVersionCode > input.versionCode) {
      throw badRequest("minSupportedVersionCode cannot exceed versionCode");
    }

    const saved = await deps.appVersionRepo.upsert(input, adminUserId);

    if (deps.auditService) {
      await deps.auditService.record({
        actorId: adminUserId,
        action: "UPDATE",
        entityType: "app_version_config",
        entityId: saved.platform,
        newValues: {
          platform: saved.platform,
          versionCode: saved.versionCode,
          versionName: saved.versionName,
          forceUpdate: saved.forceUpdate,
        },
      });
    }

    return saved;
  },
});
