import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging, type Messaging } from "firebase-admin/messaging";
import nodemailer from "nodemailer";
import type { Logger } from "pino";
import type { EmailSender, PushSender } from "../interfaces/notification.js";

export interface SmtpTransportConfig {
  host?: string | undefined;
  port: number;
  user?: string | undefined;
  pass?: string | undefined;
  from: string;
}

export interface FcmTransportConfig {
  projectId?: string | undefined;
  clientEmail?: string | undefined;
  privateKey?: string | undefined;
  logger?: Logger | undefined;
}

const normalizePrivateKey = (raw: string): string => {
  const trimmed = raw.trim();
  const unquoted =
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
      ? trimmed.slice(1, -1)
      : trimmed;
  return unquoted.replace(/\\n/g, "\n");
};

/**
 * Nodemailer SMTP adapter implementing `EmailSender`.
 */
export const createNodemailerSender = (
  config: SmtpTransportConfig
): EmailSender => {
  const transporter = config.host
    ? nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.port === 465,
        ...(config.user && config.pass
          ? { auth: { user: config.user, pass: config.pass } }
          : {}),
      })
    : null;

  return {
    async sendEmail(input) {
      if (!transporter) {
        throw new Error("SMTP transport is not configured");
      }

      const info = await transporter.sendMail({
        from: config.from,
        to: input.to,
        subject: input.subject,
        text: input.text,
      });

      return { messageId: info.messageId };
    },
  };
};

/**
 * Firebase Admin FCM adapter implementing `PushSender`.
 */
export const createFcmPushSender = (config: FcmTransportConfig): PushSender => {
  const hasCreds = Boolean(
    config.projectId?.trim() &&
    config.clientEmail?.trim() &&
    config.privateKey?.trim()
  );

  let initError: string | null = null;
  let messagingClient: Messaging | null = null;

  const initMessaging = (): Messaging | null => {
    if (!hasCreds) return null;
    if (messagingClient) return messagingClient;

    const appName = "avail-rent-fcm";
    const existing = getApps().find((a) => a.name === appName);
    const app =
      existing ??
      initializeApp(
        {
          credential: cert({
            projectId: config.projectId!.trim(),
            clientEmail: config.clientEmail!.trim(),
            privateKey: normalizePrivateKey(config.privateKey!),
          }),
        },
        appName
      );
    messagingClient = getMessaging(app);
    return messagingClient;
  };

  if (hasCreds) {
    try {
      initMessaging();
      config.logger?.info(
        { projectId: config.projectId!.trim() },
        "Firebase Admin FCM push sender initialized"
      );
    } catch (err) {
      initError =
        err instanceof Error
          ? err.message
          : "Failed to initialize Firebase Admin";
      config.logger?.error(
        { err: initError },
        "Firebase Admin FCM initialization failed"
      );
    }
  } else {
    config.logger?.warn(
      "FCM credentials missing (FCM_PROJECT_ID, FCM_CLIENT_EMAIL, FCM_PRIVATE_KEY); push notifications disabled"
    );
  }

  const getMessagingClient = (): Messaging | null => {
    if (!hasCreds || initError) return null;
    return initMessaging();
  };

  return {
    async sendPush(input) {
      const messaging = getMessagingClient();
      if (!messaging) {
        return {
          successCount: 0,
          failureCount: input.tokens.length,
          invalidTokens: [],
          errorMessage:
            initError ?? "Firebase Admin FCM credentials are not configured",
        };
      }

      const response = await messaging.sendEachForMulticast({
        tokens: [...input.tokens],
        notification: {
          title: input.title,
          body: input.body,
        },
        ...(input.data ? { data: input.data } : {}),
      });

      const invalidTokens: string[] = [];
      let firstError: string | undefined;

      response.responses.forEach((res, idx) => {
        if (!res.success) {
          const code = res.error?.code;
          if (!firstError && res.error?.message) {
            firstError = res.error.message;
          }
          if (
            code === "messaging/registration-token-not-registered" ||
            code === "messaging/invalid-registration-token"
          ) {
            const tok = input.tokens[idx];
            if (tok) invalidTokens.push(tok);
          }
        }
      });

      return {
        successCount: response.successCount,
        failureCount: response.failureCount,
        invalidTokens,
        ...(firstError ? { errorMessage: firstError } : {}),
      };
    },
  };
};
