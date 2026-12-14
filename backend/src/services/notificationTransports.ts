import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import nodemailer from "nodemailer";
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
}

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
    config.projectId && config.clientEmail && config.privateKey
  );

  const getMessagingClient = () => {
    if (!hasCreds) {
      return null;
    }

    const appName = "avail-rent-fcm";
    const existing = getApps().find((a) => a.name === appName);
    const app =
      existing ??
      initializeApp(
        {
          credential: cert({
            projectId: config.projectId!,
            clientEmail: config.clientEmail!,
            privateKey: config.privateKey!.replace(/\\n/g, "\n"),
          }),
        },
        appName
      );
    return getMessaging(app);
  };

  return {
    async sendPush(input) {
      const messaging = getMessagingClient();
      if (!messaging) {
        return {
          successCount: 0,
          failureCount: input.tokens.length,
          invalidTokens: [],
          errorMessage: "Firebase Admin FCM credentials are not configured",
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
