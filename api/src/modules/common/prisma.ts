import { PrismaClient } from '@prisma/client';

/**
 * Normalizes DATABASE_URL to cap Prisma's connection pool size so Supabase
 * Session Pooler (port 5432) is never exhausted by concurrent reads.
 */
function buildPooledDatabaseUrl(): string | undefined {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) return undefined;

  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '5');
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '20');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const pooledUrl = buildPooledDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient(
    pooledUrl
      ? {
          datasources: {
            db: { url: pooledUrl },
          },
        }
      : undefined
  );

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
