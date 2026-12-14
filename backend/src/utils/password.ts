import argon2 from "argon2";
import type { PasswordHasher } from "../interfaces/security.js";

/**
 * Factory function creating an Argon2id password hasher.
 */
export const createPasswordHasher = (): PasswordHasher => ({
  hash(plain: string) {
    return argon2.hash(plain, { type: argon2.argon2id });
  },
  verify(hash: string, plain: string) {
    return argon2.verify(hash, plain);
  },
});
