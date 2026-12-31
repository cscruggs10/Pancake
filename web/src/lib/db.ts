import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: ["error"] });

// One client per process. A new client on every reload opens another pool and can stall requests.
globalForPrisma.prisma = prisma;
