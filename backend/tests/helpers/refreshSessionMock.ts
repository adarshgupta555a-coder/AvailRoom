export interface StoredRefreshSession {
  id: string;
  userId: string;
  currentTokenId: string;
  previousTokenId: string | null;
  rotatedAt: Date | null;
  expiresAt: Date;
  revokedAt: Date | null;
}

type Where = {
  id?: string;
  userId?: string;
  currentTokenId?: string;
  revokedAt?: null;
  expiresAt?: { gt?: Date; lte?: Date };
};

/** In-memory stand-in for `prisma.refreshSession`. */
export const createRefreshSessionMock = (rows: StoredRefreshSession[] = []) => {
  const matches = (row: StoredRefreshSession, where: Where) =>
    (where.id === undefined || row.id === where.id) &&
    (where.userId === undefined || row.userId === where.userId) &&
    (where.currentTokenId === undefined ||
      row.currentTokenId === where.currentTokenId) &&
    (where.revokedAt === undefined || row.revokedAt === null) &&
    (!where.expiresAt?.gt || row.expiresAt > where.expiresAt.gt) &&
    (!where.expiresAt?.lte || row.expiresAt <= where.expiresAt.lte);

  return {
    rows,
    create: async ({ data }: { data: Partial<StoredRefreshSession> }) => {
      const row = {
        previousTokenId: null,
        rotatedAt: null,
        revokedAt: null,
        ...data,
      } as StoredRefreshSession;
      rows.push(row);
      return row;
    },
    findUnique: async ({ where }: { where: { id: string } }) =>
      rows.find((row) => row.id === where.id) ?? null,
    updateMany: async ({
      where,
      data,
    }: {
      where: Where;
      data: Partial<StoredRefreshSession>;
    }) => {
      const hits = rows.filter((row) => matches(row, where));
      for (const row of hits) Object.assign(row, data);
      return { count: hits.length };
    },
    deleteMany: async ({ where }: { where: Where }) => {
      const hits = rows.filter((row) => matches(row, where));
      for (const row of hits) rows.splice(rows.indexOf(row), 1);
      return { count: hits.length };
    },
  };
};
