/**
 * Runs before any test module is imported: ConfigModule validates the environment when
 * `AppModule` is evaluated, so these must be set first.
 */
process.env.DATABASE_URL ??= 'postgresql://cv:cv@localhost:5432/cv?schema=public';
process.env.NODE_ENV = 'test';
// Lets the suite count SQL queries and prove that nested GraphQL fields are batched.
process.env.PRISMA_LOG_QUERIES = 'true';
