import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

/**
 * Factory function creating a configured PrismaClient for PostgreSQL.
 */
export const createPrismaClient = (
  connectionString = process.env.DATABASE_URL
): PrismaClient => {
  if (!connectionString) {
    throw new Error("DATABASE_URL is missing");
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
};
