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
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];

  const nodeEnv = String(raw.NODE_ENV ?? 'development');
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
    DEFAULT_PROFILE_SLUG: String(raw.DEFAULT_PROFILE_SLUG ?? 'andrey-miasoedov'),
    PRISMA_LOG_QUERIES: String(raw.PRISMA_LOG_QUERIES ?? 'false') === 'true',
  };
}
