import type { RequestHandler, Response } from "express";
import { unauthorized } from "../errors/appError.js";
import type { IAuthService } from "../interfaces/auth.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  loginSchema,
  registerOwnerSchema,
} from "../validators/authValidator.js";

export interface AuthControllerDeps {
  authService: IAuthService;
  isProduction?: boolean | undefined;
}

export interface AuthController {
  register: RequestHandler;
  login: RequestHandler;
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

    logout: asyncHandler(async (req, res) => {
      if (req.user) {
        await deps.authService.logout(req.user.id);
      }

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
