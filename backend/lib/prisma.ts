import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { createClient } from "@libsql/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// TURSO_DATABASE_URL/TURSO_AUTH_TOKEN are set in hosted environments (Render)
// where the app talks to a remote Turso database instead of a local SQLite
// file — no persistent disk is available there. Local dev keeps using the
// plain file:./dev.db DATABASE_URL from .env, unchanged.
function createPrismaClient() {
  const tursoUrl = process.env.TURSO_DATABASE_URL;
  const tursoToken = process.env.TURSO_AUTH_TOKEN;

  if (tursoUrl && tursoToken) {
    console.log("[prisma] using Turso adapter");
    const libsql = createClient({ url: tursoUrl, authToken: tursoToken });
    const adapter = new PrismaLibSQL(libsql);
    return new PrismaClient({ adapter });
  }

  console.log("[prisma] TURSO_DATABASE_URL/TURSO_AUTH_TOKEN not set — falling back to local DATABASE_URL");
  return new PrismaClient();
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
