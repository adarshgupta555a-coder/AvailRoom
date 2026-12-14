import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import pino, { type Logger } from "pino";
import { pinoHttp } from "pino-http";

export interface AppLogger {
  info(obj: Record<string, unknown>, msg?: string): void;
  info(msg: string): void;
  warn(obj: Record<string, unknown>, msg?: string): void;
  warn(msg: string): void;
  error(obj: Record<string, unknown>, msg?: string): void;
  error(msg: string): void;
}

export interface LoggerOptions {
  level?: string | undefined;
  pretty?: boolean | undefined;
}

/**
 * Factory function creating a Pino logger with sensitive field redaction
 * and optional pino-pretty formatting for local development.
 */
export const createLogger = (options: LoggerOptions = {}): Logger => {
  const pretty = options.pretty ?? false;

  return pino({
    level:
      options.level ?? (process.env.NODE_ENV === "test" ? "silent" : "info"),
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "res.headers['set-cookie']",
        "*.password",
        "*.token",
        "*.aadhaar_no",
        "*.aadhaarNo",
      ],
      censor: "[REDACTED]",
    },
    ...(pretty
      ? {
          transport: {
            target: "pino-pretty",
            options: {
              colorize: true,
              translateTime: "SYS:dd/mm/yyyy HH:MM:ss",
              ignore: "pid,hostname",
            },
          },
        }
      : {}),
  });
};

/**
 * Factory function creating an HTTP request logger middleware with X-Request-Id propagation.
 */
export const createHttpLogger = (logger: Logger): RequestHandler => {
  const middleware = pinoHttp({
    logger,
    genReqId(req, res) {
      const incoming = req.headers["x-request-id"];
      const id =
        typeof incoming === "string" && incoming.trim().length > 0
          ? incoming.trim()
          : randomUUID();
      res.setHeader("X-Request-Id", id);
      return id;
    },
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
  });

  return middleware as unknown as RequestHandler;
};
