import { Router } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { createEnvConfig } from "../src/config/env.js";
import { createHttpLogger, createLogger } from "../src/config/logger.js";
import { conflict } from "../src/errors/appError.js";
import {
  createAuthMiddleware,
  createJwtVerifier,
  requireRole,
} from "../src/middlewares/authMiddleware.js";
import { createRateLimiter } from "../src/middlewares/rateLimiter.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";

const TEST_SECRET = "test-secret-minimum-sixteen-chars";

const buildTestApp = (
  isProduction = false,
  rateLimiter?: ReturnType<typeof createRateLimiter>
) => {
  const logger = createLogger({ level: "silent" });
  const authenticate = createAuthMiddleware(createJwtVerifier(TEST_SECRET));
  const testRouter = Router();

  testRouter.get(
    "/owner-only",
    authenticate,
    requireRole("SUPER_ADMIN", "OWNER"),
    (_req, res) => {
      res.status(200).json({ success: true, message: "Allowed" });
    }
  );

  testRouter.post(
    "/validate",
    asyncHandler(async (req, res) => {
      const data = z.object({ name: z.string().min(2) }).parse(req.body);
      res.status(200).json({ success: true, data });
    })
  );

  testRouter.get(
    "/conflict",
    asyncHandler(async () => {
      throw conflict("Duplicate monthly invoice");
    })
  );

  testRouter.get(
    "/crash",
    asyncHandler(async () => {
      throw new Error("Sensitive internal error");
    })
  );

  return createApp({
    authenticate,
    isProduction,
    httpLogger: createHttpLogger(logger),
    logger,
    rateLimiter,
    routes: [{ path: "/api/v1/test", router: testRouter }],
  });
};

describe("Env validation", () => {
  it("parses defaults and requires JWT_SECRET in production", () => {
    const devEnv = createEnvConfig({ NODE_ENV: "development", PORT: "8000" });
    expect(devEnv.port).toBe(8000);
    expect(devEnv.jwtSecretIsEphemeral).toBe(true);
    expect(devEnv.logLevel).toBe("debug");

    expect(() => createEnvConfig({ NODE_ENV: "production" })).toThrow(
      /JWT_SECRET/
    );

    const prodEnv = createEnvConfig({
      NODE_ENV: "production",
      JWT_SECRET: "production-secret-at-least-16-chars",
    });
    expect(prodEnv.jwtSecretIsEphemeral).toBe(false);
    expect(prodEnv.logLevel).toBe("info");
  });
  it("creates a pino-pretty logger when pretty option is enabled", () => {
    const prettyLogger = createLogger({ level: "silent", pretty: true });
    expect(typeof prettyLogger.info).toBe("function");
    expect(typeof prettyLogger.error).toBe("function");
  });
});

describe("Simple SOLID backend", () => {
  const app = buildTestApp(false);

  it("returns 200 on health check and sets X-Request-Id", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("returns 404 on unknown routes", async () => {
    const res = await request(app).get("/api/unknown");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe("NOT_FOUND");
  });

  it("rejects /api/v1/auth/me without token", async () => {
    const res = await request(app).get("/api/v1/auth/me");
    expect(res.status).toBe(401);
  });

  it("rejects invalid JWT token", async () => {
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer invalid-token");
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_TOKEN");
  });

  it("authenticates valid Bearer and Cookie JWT tokens", async () => {
    const token = jwt.sign(
      { role: "OWNER", tokenType: "access" },
      TEST_SECRET,
      {
        subject: "owner-1",
        expiresIn: "1h",
      }
    );

    const bearerRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(bearerRes.status).toBe(200);
    expect(bearerRes.body.data.user.id).toBe("owner-1");
    expect(bearerRes.body.data.user.role).toBe("OWNER");

    const cookieRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", `access_token=${token}`);
    expect(cookieRes.status).toBe(200);
  });

  it("enforces role authorization (403 for TENANT, 200 for OWNER)", async () => {
    const tenantToken = jwt.sign(
      { role: "TENANT", tokenType: "access" },
      TEST_SECRET,
      {
        subject: "t-1",
      }
    );
    const ownerToken = jwt.sign(
      { role: "OWNER", tokenType: "access" },
      TEST_SECRET,
      {
        subject: "o-1",
      }
    );

    const forbiddenRes = await request(app)
      .get("/api/v1/test/owner-only")
      .set("Authorization", `Bearer ${tenantToken}`);
    expect(forbiddenRes.status).toBe(403);

    const allowedRes = await request(app)
      .get("/api/v1/test/owner-only")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(allowedRes.status).toBe(200);
  });

  it("handles Zod validation, malformed JSON, and AppError", async () => {
    const valRes = await request(app)
      .post("/api/v1/test/validate")
      .send({ name: "" });
    expect(valRes.status).toBe(400);

    const jsonRes = await request(app)
      .post("/api/v1/test/validate")
      .set("Content-Type", "application/json")
      .send("{bad-json");
    expect(jsonRes.status).toBe(400);

    const conflictRes = await request(app).get("/api/v1/test/conflict");
    expect(conflictRes.status).toBe(409);
  });

  it("sanitizes 500 error messages in production", async () => {
    const prodApp = buildTestApp(true);
    const res = await request(prodApp).get("/api/v1/test/crash");
    expect(res.status).toBe(500);
    expect(res.body.code).toBe("INTERNAL_SERVER_ERROR");
    expect(res.body.message).toBe("Internal server error");
  });

  it("enforces rate limiting with 429 TOO_MANY_REQUESTS", async () => {
    const limitedApp = buildTestApp(
      false,
      createRateLimiter({ windowMs: 60_000, max: 2 })
    );

    expect((await request(limitedApp).get("/api/health")).status).toBe(200);
    expect((await request(limitedApp).get("/api/health")).status).toBe(200);

    const blocked = await request(limitedApp).get("/api/health");
    expect(blocked.status).toBe(429);
    expect(blocked.body.success).toBe(false);
    expect(blocked.body.code).toBe("TOO_MANY_REQUESTS");
  });

  it("serves OpenAPI JSON specification and Swagger UI at /api/docs", async () => {
    const app = buildTestApp(false);

    const specRes = await request(app).get("/api/docs/openapi.json");
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe("3.0.3");
    expect(specRes.body.info.title).toBe("Avail Rent API");
    expect(specRes.body.paths["/api/v1/auth/login"]).toBeDefined();
    expect(specRes.body.paths["/api/v1/invoices/draft"]).toBeDefined();
    expect(
      specRes.body.paths["/api/v1/exports/reports/financial/pdf"]
    ).toBeDefined();
    expect(
      specRes.body.paths["/api/v1/jobs/monthly-billing/run"]
    ).toBeDefined();

    // Swagger routes match implemented endpoints
    expect(specRes.body.paths["/api/v1/tenants/{id}/login"].put).toBeDefined();
    expect(
      specRes.body.paths["/api/v1/tenants/{id}/login"].patch
    ).toBeUndefined();
    expect(
      specRes.body.paths["/api/v1/tenants/{id}/archive"].post
    ).toBeDefined();
    expect(specRes.body.paths["/api/v1/rooms"].get).toBeDefined();
    expect(specRes.body.paths["/api/v1/auth/refresh"].post).toBeDefined();
    expect(
      specRes.body.paths["/api/v1/auth/forgot-password"].post
    ).toBeDefined();
    expect(
      specRes.body.paths["/api/v1/auth/reset-password"].post
    ).toBeDefined();
    expect(
      specRes.body.paths["/api/v1/auth/change-password"].post
    ).toBeDefined();
    expect(specRes.body.paths["/api/v1/uploads"].post).toBeDefined();

    // Zod-generated request body schemas are wired across core modules
    const pathsWithBodies = [
      ["/api/v1/auth/login", "post"],
      ["/api/v1/properties", "post"],
      ["/api/v1/properties/{propertyId}/rooms/bulk", "post"],
      ["/api/v1/tenants", "post"],
      ["/api/v1/tenants/{id}/login", "put"],
      ["/api/v1/tenancies", "post"],
      ["/api/v1/invoices/draft", "post"],
      ["/api/v1/payments", "post"],
      ["/api/v1/expenses", "post"],
      ["/api/v1/deposits/{tenancyId}/transactions", "post"],
      ["/api/v1/notifications/devices", "post"],
      ["/api/v1/admin/subscription-payments/{id}/verify", "post"],
    ] as const;
    for (const [pathKey, method] of pathsWithBodies) {
      expect(
        specRes.body.paths[pathKey][method].requestBody?.content?.[
          "application/json"
        ]?.schema,
        `${method.toUpperCase()} ${pathKey} should have requestBody schema`
      ).toBeDefined();
    }

    // Notification list response documents top-level unreadCount beside data and meta
    const notifRespSchema =
      specRes.body.components.schemas.NotificationListResponse;
    expect(notifRespSchema.required).toEqual(
      expect.arrayContaining(["success", "data", "unreadCount", "meta"])
    );
    expect(notifRespSchema.properties.unreadCount.type).toBe("integer");

    const uiRes = await request(app).get("/api/docs/");
    expect(uiRes.status).toBe(200);
    expect(uiRes.headers["content-type"]).toContain("text/html");
    expect(uiRes.text).toContain("Avail Rent API Docs");
    expect(specRes.body.servers[0].url).toBe("/");
  });

  it("handles X-Forwarded-For behind reverse proxy without rate-limiter validation errors", async () => {
    const proxiedApp = buildTestApp(
      false,
      createRateLimiter({ windowMs: 60_000, max: 5 })
    );

    const res = await request(proxiedApp)
      .get("/api/health")
      .set("X-Forwarded-For", "203.0.113.10");
    expect(res.status).toBe(200);
  });
});
