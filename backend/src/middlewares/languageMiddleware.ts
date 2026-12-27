import type { RequestHandler } from "express";
import { normalizeLang } from "../i18n/index.js";

/**
 * Parses `Accept-Language` (`en | hi | gu`, fallback `en`) and attaches `req.lang`.
 */
export const languageMiddleware: RequestHandler = (req, res, next) => {
  const lang = normalizeLang(req.headers["accept-language"]);
  req.lang = lang;
  res.setHeader("Content-Language", lang);
  next();
};
