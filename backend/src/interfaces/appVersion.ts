export type AppPlatform = "android";

export interface AppVersionData {
  platform: AppPlatform;
  versionCode: number;
  versionName: string;
  apkUrl: string;
  minSupportedVersionCode: number;
  forceUpdate: boolean;
  notes: string;
}

export interface UpsertAppVersionInput {
  platform: AppPlatform;
  versionCode: number;
  versionName: string;
  apkUrl: string;
  minSupportedVersionCode: number;
  forceUpdate: boolean;
  notes: string;
}

export interface IAppVersionRepository {
  findByPlatform(platform: AppPlatform): Promise<AppVersionData | null>;
  upsert(
    input: UpsertAppVersionInput,
    updatedById: string
  ): Promise<AppVersionData>;
}

export interface IAppVersionService {
  getVersion(platform: AppPlatform): Promise<AppVersionData>;
  upsertVersion(
    input: UpsertAppVersionInput,
    adminUserId: string
  ): Promise<AppVersionData>;
}
