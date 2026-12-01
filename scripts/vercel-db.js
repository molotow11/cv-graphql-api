/**
 * Vercel equivalent of `docker-entrypoint.sh`: the two database steps that a container runs on
 * every start have to happen at build time there, because a Vercel deployment has no entrypoint.
 *
 * Runs as part of `vercel-build`, i.e. after the app is compiled (it seeds the compiled
 * `dist/prisma/seed.js`, exactly the file the Docker entrypoint uses), in the same order as Docker:
 *   1. `prisma migrate deploy` to reach the committed schema;
 *   2. `node dist/prisma/seed.js` to converge the CV data.
 * Both are idempotent, so every redeploy is safe and a change to `prisma/seed-data/cv.ts` reaches
 * production with the code that depends on it.
 *
 * Two details that make this work where a naive `prisma migrate deploy && …` build command does not:
 *   - the CLI is invoked through its JS entry, not the `.bin` shim: a custom Build Command runs
 *     without `node_modules/.bin` on PATH, which is what produces `prisma: command not found` (127);
 *   - anything that is not a production deployment is skipped. Preview deployments share
 *     `DATABASE_URL` with production by default, so a pull request would otherwise migrate and
 *     reseed the live database. Override with `FORCE_DB_DEPLOY=true` when you really mean it.
 */
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
/** Invoke CLIs through their JS entry, not the `.bin` shim, which is not on PATH inside Vercel builds. */
const PRISMA_CLI = path.join(ROOT, 'node_modules', 'prisma', 'build', 'index.js');
/** Compiled by `yarn build` (tsconfig.build.json includes `prisma`), so run this script after it. */
const SEED_SCRIPT = path.join(ROOT, 'dist', 'prisma', 'seed.js');

const TAG = '[vercel-db]';

function log(message) {
  console.log(`${TAG} ${message}`);
}

function fail(message, hints = []) {
  console.error(`${TAG} ${message}`);
  for (const hint of hints) console.error(`${TAG}   -> ${hint}`);
  process.exit(1);
}

/** Runs a step in the project root with inherited stdio and stops the build on a non-zero exit. */
function run(step, command, args, env) {
  log(step);
  const result = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit', env });
  if (result.error) fail(`Could not run "${command}": ${result.error.message}`);
  if (result.status !== 0) {
    fail(`${step.replace(/\.\.\.$/, '')} failed (exit ${result.status ?? 'signal'}).`, [
      'Check the DATABASE_URL of this Vercel environment: the database must be reachable from builds.',
    ]);
  }
}

function main() {
  const vercelEnv = process.env.VERCEL_ENV;
  if (vercelEnv && vercelEnv !== 'production' && process.env.FORCE_DB_DEPLOY !== 'true') {
    log(`VERCEL_ENV=${vercelEnv}: only production deployments migrate and seed. Skipping.`);
    return;
  }

  if (!fs.existsSync(SEED_SCRIPT)) {
    fail(`Compiled seed not found at ${path.relative(ROOT, SEED_SCRIPT)}.`, [
      'Run this script after the app is built: `yarn build && node scripts/vercel-db.js`.',
    ]);
  }

  /**
   * Hosted Postgres providers expose a pooled URL for the serverless runtime and an unpooled one
   * for administration. Migrations carry DDL, which a transaction-mode pooler cannot proxy, so
   * `DIRECT_URL` wins when it is defined and `DATABASE_URL` is the fallback.
   */
  const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!databaseUrl) {
    fail('Neither DIRECT_URL nor DATABASE_URL is set for this environment.', [
      'Add DATABASE_URL in Vercel -> Project -> Settings -> Environment Variables, then redeploy.',
    ]);
  }
  // Passed explicitly so migrate and seed agree on the same target, whatever the shell holds.
  const env = { ...process.env, DATABASE_URL: databaseUrl };

  run('Applying database migrations...', process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], env);
  run('Seeding database...', process.execPath, [SEED_SCRIPT], env);
  log('Database is ready.');
}

main();
