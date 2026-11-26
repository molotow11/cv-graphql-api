/**
 * Fail fast at boot on a broken environment instead of on the first request.
 * Hand-rolled on purpose: four variables do not justify a validation library.
 */
export interface Env {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  DEFAULT_PROFILE_SLUG: string;
  PRISMA_LOG_QUERIES: boolean;
  ACCESS_KEY: string;
}

/** Environment variables arrive as strings; anything else is a programming error, not a value. */
function readString(value: unknown, fallback: string): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];

  const nodeEnv = readString(raw.NODE_ENV, 'development');
  if (!['development', 'production', 'test'].includes(nodeEnv)) {
    errors.push(`NODE_ENV must be development | production | test, got "${nodeEnv}"`);
  }

  const port = Number(raw.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    errors.push(`PORT must be a valid port number, got "${String(raw.PORT)}"`);
  }

  const databaseUrl = typeof raw.DATABASE_URL === 'string' ? raw.DATABASE_URL : '';
  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) {
    errors.push('DATABASE_URL must be a postgresql:// connection string');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment:\n  - ${errors.join('\n  - ')}`);
  }

  return {
    NODE_ENV: nodeEnv as Env['NODE_ENV'],
    PORT: port,
    DATABASE_URL: databaseUrl,
    DEFAULT_PROFILE_SLUG: readString(raw.DEFAULT_PROFILE_SLUG, 'andrey-miasoedov'),
    PRISMA_LOG_QUERIES: readString(raw.PRISMA_LOG_QUERIES, 'false') === 'true',
    ACCESS_KEY: readString(raw.ACCESS_KEY, ''),
  };
}
