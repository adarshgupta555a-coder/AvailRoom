import type { RequestHandler, Response } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IAuthService } from "../interfaces/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerOwnerSchema,
  resetPasswordSchema,
} from "../validators/authValidator.js";

export interface AuthControllerDeps {
  authService: IAuthService;
  isProduction?: boolean | undefined;
}

export interface AuthController {
  register: RequestHandler;
  login: RequestHandler;
  refresh: RequestHandler;
  forgotPassword: RequestHandler;
  resetPassword: RequestHandler;
  changePassword: RequestHandler;
  logout: RequestHandler;
  me: RequestHandler;
}

const AUTH_COOKIE_NAME = "access_token";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const setAuthCookie = (
  res: Response,
  token: string,
  isProduction: boolean
): void => {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    maxAge: ONE_DAY_MS,
    path: "/",
  });
};

/**
 * HTTP controller handling owner registration, login, logout, and current-user profile.
 */
export const createAuthController = (
  deps: AuthControllerDeps
): AuthController => {
  const isProduction = deps.isProduction ?? false;

  return {
    register: asyncHandler(async (req, res) => {
      const body = registerOwnerSchema.parse(req.body);
      const result = await deps.authService.registerOwner(body);
      setAuthCookie(res, result.token, isProduction);

      res.status(201).json({
        success: true,
        data: result,
      });
    }),

    login: asyncHandler(async (req, res) => {
      const body = loginSchema.parse(req.body);
      const result = await deps.authService.login(body);
      setAuthCookie(res, result.token, isProduction);

      res.status(200).json({
        success: true,
        data: result,
      });
    }),

    refresh: asyncHandler(async (req, res) => {
      const body = refreshTokenSchema.parse(req.body ?? {});
      const cookieRefresh =
        typeof req.cookies?.refresh_token === "string"
          ? req.cookies.refresh_token
          : undefined;
      const tokenInput = body.refreshToken ?? cookieRefresh;
      if (!tokenInput || !deps.authService.refresh) {
        throw unauthorized("Refresh token is required");
      }

      const result = await deps.authService.refresh(tokenInput);
      setAuthCookie(res, result.token, isProduction);
      res.status(200).json({
        success: true,
        data: result,
      });
    }),

    forgotPassword: asyncHandler(async (req, res) => {
      const body = forgotPasswordSchema.parse(req.body);
      const result = await deps.authService.forgotPassword?.(body.identifier);
      res.status(200).json({
        success: true,
        data: result ?? { requested: true },
      });
    }),

    resetPassword: asyncHandler(async (req, res) => {
      const body = resetPasswordSchema.parse(req.body);
      await deps.authService.resetPassword?.(body.token, body.newPassword);
      res.status(200).json({
        success: true,
        data: { reset: true },
      });
    }),

    changePassword: asyncHandler(async (req, res) => {
      if (!req.user) {
        throw unauthorized();
      }
      const body = changePasswordSchema.parse(req.body);
      await deps.authService.changePassword?.(
        req.user.id,
        body.currentPassword,
        body.newPassword
      );
      res.status(200).json({
        success: true,
        data: { changed: true },
      });
    }),

    logout: asyncHandler(async (req, res) => {
      const body = refreshTokenSchema.safeParse(req.body ?? {});
      await deps.authService.logout({
        userId: req.user?.id,
        sessionId: req.user?.sessionId,
        refreshToken: body.success ? body.data.refreshToken : undefined,
      });

      res.clearCookie(AUTH_COOKIE_NAME, {
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
        path: "/",
      });

      res.status(200).json({
        success: true,
        message: "Logged out successfully",
      });
    }),

    me: asyncHandler(async (req, res) => {
      if (!req.user) {
        throw unauthorized();
      }

      const result = await deps.authService.getMe(req.user.id);
      res.status(200).json({
        success: true,
        data: result,
      });
    }),
  };
};
