import { validateEnv } from './env.validation';

const valid = {
  NODE_ENV: 'production',
  PORT: '3000',
  DATABASE_URL: 'postgresql://cv:cv@localhost:5432/cv?schema=public',
  DEFAULT_PROFILE_SLUG: 'andrey-miasoedov',
  PRISMA_LOG_QUERIES: 'true',
  ACCESS_KEY: 'dev-key',
};

describe('validateEnv', () => {
  it('returns typed values for a valid environment', () => {
    expect(validateEnv(valid)).toEqual({
      NODE_ENV: 'production',
      PORT: 3000,
      DATABASE_URL: valid.DATABASE_URL,
      DEFAULT_PROFILE_SLUG: 'andrey-miasoedov',
      PRISMA_LOG_QUERIES: true,
      ACCESS_KEY: 'dev-key',
    });
  });

  it('applies defaults for optional variables', () => {
    const { NODE_ENV, PORT, DATABASE_URL, DEFAULT_PROFILE_SLUG, PRISMA_LOG_QUERIES, ACCESS_KEY } =
      validateEnv({
        DATABASE_URL: valid.DATABASE_URL,
      });

    expect({ NODE_ENV, PORT, DEFAULT_PROFILE_SLUG, PRISMA_LOG_QUERIES }).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DEFAULT_PROFILE_SLUG: 'andrey-miasoedov',
      PRISMA_LOG_QUERIES: false,
    });
    expect(DATABASE_URL).toBe(valid.DATABASE_URL);
    // Empty, not undefined: ApiKeyGuard treats a missing key as "deny everything".
    expect(ACCESS_KEY).toBe('');
  });

  it('rejects a missing or non-postgres DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({ DATABASE_URL: 'mysql://localhost/cv' })).toThrow(/DATABASE_URL/);
  });

  it('rejects an invalid PORT', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...valid, PORT: 'http' })).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => validateEnv({ ...valid, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('falls back to defaults instead of stringifying non-string values', () => {
    // ConfigModule can receive values from programmatic config; an object must not become
    // the string "[object Object]" and silently pass or fail validation with a cryptic value.
    expect(validateEnv({ ...valid, NODE_ENV: {}, DEFAULT_PROFILE_SLUG: {} }).NODE_ENV).toBe(
      'development',
    );
  });
});
