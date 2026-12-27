import type { PrismaClient } from "../generated/prisma/client.js";
import type {
  AppPlatform,
  AppVersionData,
  IAppVersionRepository,
  UpsertAppVersionInput,
} from "../interfaces/appVersion.js";

const toAppVersionData = (row: {
  platform: string;
  versionCode: number;
  versionName: string;
  apkUrl: string;
  minSupportedVersionCode: number;
  forceUpdate: boolean;
  notes: string;
}): AppVersionData => ({
  platform: (row.platform === "android" ? "android" : "android") as AppPlatform,
  versionCode: row.versionCode,
  versionName: row.versionName,
  apkUrl: row.apkUrl,
  minSupportedVersionCode: row.minSupportedVersionCode,
  forceUpdate: row.forceUpdate,
  notes: row.notes,
});

export const createAppVersionRepository = (
  prisma: PrismaClient
): IAppVersionRepository => ({
  async findByPlatform(platform: AppPlatform): Promise<AppVersionData | null> {
    const row = await prisma.appVersionConfig.findUnique({
      where: { platform },
    });
    return row ? toAppVersionData(row) : null;
  },

  async upsert(
    input: UpsertAppVersionInput,
    updatedById: string
  ): Promise<AppVersionData> {
    const row = await prisma.appVersionConfig.upsert({
      where: { platform: input.platform },
      create: {
        platform: input.platform,
        versionCode: input.versionCode,
        versionName: input.versionName,
        apkUrl: input.apkUrl,
        minSupportedVersionCode: input.minSupportedVersionCode,
        forceUpdate: input.forceUpdate,
        notes: input.notes,
        updatedById,
      },
      update: {
        versionCode: input.versionCode,
        versionName: input.versionName,
        apkUrl: input.apkUrl,
        minSupportedVersionCode: input.minSupportedVersionCode,
        forceUpdate: input.forceUpdate,
        notes: input.notes,
        updatedById,
      },
    });
    return toAppVersionData(row);
  },
});
