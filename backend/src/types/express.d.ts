import type { SupportedLang } from "../i18n/index.js";
import type { AuthUser } from "../interfaces/security.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser | undefined;
      lang?: SupportedLang | undefined;
    }
  }
}
