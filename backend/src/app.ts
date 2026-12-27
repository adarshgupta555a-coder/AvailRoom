import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Application, type RequestHandler } from "express";
import helmet from "helmet";
import type { AppLogger } from "./config/logger.js";
import {
  createErrorHandler,
  notFoundHandler,
} from "./middlewares/errorHandler.js";
import { languageMiddleware } from "./middlewares/languageMiddleware.js";
import { createDocsRouter } from "./routes/docsRoutes.js";
import { createHealthRouter, type RouteMount } from "./routes/index.js";

export type { RouteMount };

export interface AppDeps {
  authenticate: RequestHandler;
  clientUrl?: string | undefined;
  isProduction?: boolean | undefined;
  httpLogger?: RequestHandler | undefined;
  logger?: AppLogger | undefined;
  rateLimiter?: RequestHandler | undefined;
  routes?: readonly RouteMount[] | undefined;
}

/**
 * Factory function creating the Express application with injected dependencies.
 */
export const createApp = (deps: AppDeps): Application => {
  const app: Application = express();
  app.set("trust proxy", 1);

  if (deps.httpLogger) {
    app.use(deps.httpLogger);
  }

  const strictHelmet = helmet();
  const docsHelmet = helmet({ contentSecurityPolicy: false });
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/docs")) {
      docsHelmet(req, res, next);
      return;
    }
    strictHelmet(req, res, next);
  });
  const corsOrigin = deps.clientUrl
    ? deps.clientUrl.includes(",")
      ? deps.clientUrl.split(",").map((item) => item.trim())
      : deps.clientUrl
    : "http://localhost:3000";

  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(languageMiddleware);
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(
    "/uploads",
    (_req, res, next) => {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      next();
    },
    express.static(path.resolve(process.cwd(), "uploads"))
  );

  if (deps.rateLimiter) {
    app.use("/api", deps.rateLimiter);
  }

  const mountedPaths = new Set<string>();
  if (deps.routes) {
    for (const mount of deps.routes) {
      mountedPaths.add(mount.path);
      app.use(mount.path, mount.router);
    }
  }

  if (!mountedPaths.has("/api/health")) {
    app.use("/api/health", createHealthRouter());
  }

  if (!mountedPaths.has("/api/docs")) {
    app.use("/api/docs", createDocsRouter());
  }

  if (!mountedPaths.has("/api/v1/auth")) {
    app.get("/api/v1/auth/me", deps.authenticate, (req, res) => {
      res.status(200).json({
        success: true,
        data: { user: req.user },
      });
    });
  }

  // Catch-all 404 & centralized error handler
  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.isProduction, deps.logger));

  return app;
};
