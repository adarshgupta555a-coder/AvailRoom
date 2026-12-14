import type { AuthUser } from "../interfaces/security.js";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser | undefined;
    }
  }
}
