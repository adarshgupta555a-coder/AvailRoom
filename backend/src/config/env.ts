import { randomBytes } from "node:crypto";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  CLIENT_URL: z.string().min(1).default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(16).optional(),
  JWT_REFRESH_SECRET: z.string().min(16).optional(),
  JWT_EXPIRES_IN: z.string().min(1).default("1d"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  BUSINESS_TIMEZONE: z.string().min(1).default("Asia/Kolkata"),
  REDIS_URL: z.string().min(1).optional(),
  ENABLE_BACKGROUND_WORKERS: z.coerce.boolean().default(false),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().max(65535).default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  SMTP_FROM: z.string().email().default("no-reply@availrent.local"),
  FCM_PROJECT_ID: z.string().min(1).optional(),
  FCM_CLIENT_EMAIL: z.string().min(1).optional(),
  FCM_PRIVATE_KEY: z.string().min(1).optional(),
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  PUBLIC_BASE_URL: z.string().min(1).optional(),
  APP_ANDROID_VERSION_CODE: z.coerce.number().int().positive().default(1),
  APP_ANDROID_VERSION_NAME: z.string().min(1).default("1.0.0"),
  APP_ANDROID_APK_URL: z.string().min(1).optional(),
  APP_ANDROID_MIN_SUPPORTED_VERSION_CODE: z.coerce
    .number()
    .int()
    .positive()
    .default(1),
  APP_ANDROID_FORCE_UPDATE: z.coerce.boolean().default(false),
  APP_ANDROID_RELEASE_NOTES: z.string().default(""),
});

export interface EnvConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  clientUrl: string;
  databaseUrl?: string | undefined;
  jwtSecret: string;
  jwtRefreshSecret?: string | undefined;
  jwtExpiresIn: string;
  jwtSecretIsEphemeral: boolean;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  rateLimitWindowMs: number;
  rateLimitMax: number;
  businessTimezone: string;
  redisUrl?: string | undefined;
  enableBackgroundWorkers: boolean;
  smtpHost?: string | undefined;
  smtpPort: number;
  smtpUser?: string | undefined;
  smtpPass?: string | undefined;
  smtpFrom: string;
  fcmProjectId?: string | undefined;
  fcmClientEmail?: string | undefined;
  fcmPrivateKey?: string | undefined;
  cloudinaryCloudName?: string | undefined;
  cloudinaryApiKey?: string | undefined;
  cloudinaryApiSecret?: string | undefined;
  publicBaseUrl?: string | undefined;
  appAndroidVersionCode: number;
  appAndroidVersionName: string;
  appAndroidApkUrl?: string | undefined;
  appAndroidMinSupportedVersionCode: number;
  appAndroidForceUpdate: boolean;
  appAndroidReleaseNotes: string;
}

/**
 * Validates environment variables with Zod and returns a frozen config object.
 */
export const createEnvConfig = (
  source: Record<string, string | undefined> = process.env
): EnvConfig => {
  const parsed = envSchema.parse(source);

  if (parsed.NODE_ENV === "production" && !parsed.JWT_SECRET) {
    throw new Error(
      "JWT_SECRET environment variable is required in production"
    );
  }

  const defaultLogLevel =
    parsed.NODE_ENV === "test"
      ? "silent"
      : parsed.NODE_ENV === "production"
        ? "info"
        : "debug";

  return Object.freeze({
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    clientUrl: parsed.CLIENT_URL,
    databaseUrl: parsed.DATABASE_URL,
    jwtSecret: parsed.JWT_SECRET ?? randomBytes(32).toString("hex"),
    jwtRefreshSecret: parsed.JWT_REFRESH_SECRET,
    jwtExpiresIn: parsed.JWT_EXPIRES_IN,
    jwtSecretIsEphemeral: !parsed.JWT_SECRET,
    logLevel: parsed.LOG_LEVEL ?? defaultLogLevel,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
    rateLimitMax: parsed.RATE_LIMIT_MAX,
    businessTimezone: parsed.BUSINESS_TIMEZONE,
    redisUrl: parsed.REDIS_URL,
    enableBackgroundWorkers: parsed.ENABLE_BACKGROUND_WORKERS,
    smtpHost: parsed.SMTP_HOST,
    smtpPort: parsed.SMTP_PORT,
    smtpUser: parsed.SMTP_USER,
    smtpPass: parsed.SMTP_PASS,
    smtpFrom: parsed.SMTP_FROM,
    fcmProjectId: parsed.FCM_PROJECT_ID,
    fcmClientEmail: parsed.FCM_CLIENT_EMAIL,
    fcmPrivateKey: parsed.FCM_PRIVATE_KEY,
    cloudinaryCloudName: parsed.CLOUDINARY_CLOUD_NAME,
    cloudinaryApiKey: parsed.CLOUDINARY_API_KEY,
    cloudinaryApiSecret: parsed.CLOUDINARY_API_SECRET,
    publicBaseUrl: parsed.PUBLIC_BASE_URL,
    appAndroidVersionCode: parsed.APP_ANDROID_VERSION_CODE,
    appAndroidVersionName: parsed.APP_ANDROID_VERSION_NAME,
    appAndroidApkUrl: parsed.APP_ANDROID_APK_URL,
    appAndroidMinSupportedVersionCode:
      parsed.APP_ANDROID_MIN_SUPPORTED_VERSION_CODE,
    appAndroidForceUpdate: parsed.APP_ANDROID_FORCE_UPDATE,
    appAndroidReleaseNotes: parsed.APP_ANDROID_RELEASE_NOTES,
  });
};
