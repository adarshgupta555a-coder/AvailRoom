import { Router, type RequestHandler } from "express";
import type { AuthController } from "../controllers/authController.js";

export interface AuthRouterDeps {
  authController: AuthController;
  authenticate: RequestHandler;
  authRateLimiter?: RequestHandler | undefined;
}

/**
 * Express router factory for `/api/v1/auth` endpoints.
 */
export const createAuthRouter = (deps: AuthRouterDeps): Router => {
  const router = Router();
  const limitMiddleware: RequestHandler[] = deps.authRateLimiter
    ? [deps.authRateLimiter]
    : [];

  router.post("/register", ...limitMiddleware, deps.authController.register);
  router.post("/login", ...limitMiddleware, deps.authController.login);
  router.post("/refresh", ...limitMiddleware, deps.authController.refresh);
  router.post(
    "/forgot-password",
    ...limitMiddleware,
    deps.authController.forgotPassword
  );
  router.post(
    "/reset-password",
    ...limitMiddleware,
    deps.authController.resetPassword
  );
  router.post(
    "/change-password",
    deps.authenticate,
    deps.authController.changePassword
  );
  router.post("/logout", deps.authController.logout);
  router.get("/me", deps.authenticate, deps.authController.me);

  return router;
};
