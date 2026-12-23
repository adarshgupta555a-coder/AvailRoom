import type { PrismaClient } from "../generated/prisma/client.js";
import type { IRefreshSessionRepository } from "../interfaces/auth.js";

/**
 * A client that lost the refresh response may retry with the previous token
 * for this long before the retry is treated as token theft.
 */
const ROTATION_RETRY_WINDOW_MS = 60 * 1000;

/**
 * Data Access Layer for refresh-token sessions (one row per logged-in device).
 */
export const createRefreshSessionRepository = (
  prisma: PrismaClient
): IRefreshSessionRepository => ({
  async create(input) {
    await prisma.refreshSession.deleteMany({
      where: { userId: input.userId, expiresAt: { lte: new Date() } },
    });
    await prisma.refreshSession.create({
      data: {
        id: input.sessionId,
        userId: input.userId,
        currentTokenId: input.tokenId,
        expiresAt: input.expiresAt,
      },
    });
  },

  async rotate(input) {
    const now = new Date();
    const rotated = await prisma.refreshSession.updateMany({
      where: {
        id: input.sessionId,
        userId: input.userId,
        currentTokenId: input.tokenId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        currentTokenId: input.nextTokenId,
        previousTokenId: input.tokenId,
        rotatedAt: now,
        expiresAt: input.expiresAt,
      },
    });
    if (rotated.count === 1) return input.nextTokenId;

    const session = await prisma.refreshSession.findUnique({
      where: { id: input.sessionId },
    });
    if (
      !session ||
      session.userId !== input.userId ||
      session.revokedAt ||
      session.expiresAt <= now
    ) {
      return null;
    }

    const isRecentRetry =
      session.previousTokenId === input.tokenId &&
      session.rotatedAt !== null &&
      now.getTime() - session.rotatedAt.getTime() <= ROTATION_RETRY_WINDOW_MS;
    if (isRecentRetry) return session.currentTokenId;

    // An already-replaced token was replayed: end the session on this device.
    await this.revoke(input.sessionId, input.userId);
    return null;
  },

  async revoke(sessionId, userId) {
    await prisma.refreshSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
});
