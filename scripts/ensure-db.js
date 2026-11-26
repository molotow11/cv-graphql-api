/**
 * Makes `yarn dev` self-sufficient: no manual `docker compose up -d db` step.
 *
 * Runs as the `predev` hook, in the same order docker-entrypoint.sh uses, so local
 * development and Docker cannot drift apart:
 *   1. bring up the `db` service from docker-compose.yml and wait until Postgres accepts
 *      TCP connections — a container that merely "exists" is not a ready database;
 *   2. `prisma migrate deploy` to reach the committed schema;
 *   3. seed, but only when the database is completely empty, so rows added while poking
 *      at the API survive a restart (the seed replaces child collections wholesale).
 *
 * A database that already answers is never touched: when DATABASE_URL points at a local
 * Postgres or a remote one, the script probes it and moves straight to migrations. Every
 * failure exits non-zero, so `yarn dev` stops here instead of booting an API that cannot
 * serve a single query (`PrismaClientInitializationError` / P1001).
 */
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const path = require('path');

const ROOT = path.join(__dirname, '..');
/** Invoke CLIs through their JS entry, not the `.bin` shim, which spawnSync cannot launch on Windows. */
const PRISMA_CLI = path.join(ROOT, 'node_modules', 'prisma', 'build', 'index.js');
const TS_NODE_CLI = path.join(ROOT, 'node_modules', 'ts-node', 'dist', 'bin.js');

const TAG = '[ensure-db]';
const PROBE_TIMEOUT_MS = 1500;
const START_TIMEOUT_MS = Number(process.env.DB_START_TIMEOUT_MS) || 90_000;
/** Hosts `docker compose up -d db` can be responsible for; anything else is the caller's problem. */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);

// Same known-broken mirror as scripts/prisma-generate.js: clear the deprecated var so a stale
// value cannot break an on-demand engine download in the middle of migrating.
delete process.env.PRISMA_BINARIES_MIRROR;
process.env.PRISMA_ENGINES_MIRROR = 'https://binaries.prisma.sh';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function log(message) {
  console.log(`${TAG} ${message}`);
}

function fail(message, hints = []) {
  console.error(`${TAG} ${message}`);
  for (const hint of hints) console.error(`${TAG}   -> ${hint}`);
  process.exit(1);
}

/**
 * Minimal .env reader. Real environment variables win, so CI and one-off overrides such as
 * `DATABASE_URL=postgresql://... yarn dev` keep working.
 */
function loadDotEnv(file) {
  let contents;
  try {
    contents = fs.readFileSync(file, 'utf8');
  } catch {
    return;
  }
  for (const line of contents.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) continue;
    if (process.env[match[1]] !== undefined) continue;
    const quoted = /^(['"])(.*)\1$/.exec(match[2]);
    process.env[match[1]] = quoted ? quoted[2] : match[2];
  }
}

/** DATABASE_URL is the single source of truth for where the app connects, so it drives the probe too. */
function databaseTarget() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    fail('DATABASE_URL is not set and .env could not supply it.', [
      'Copy the template: `Copy-Item .env.example .env` (Windows) or `cp .env.example .env`',
      'Then run `yarn dev` again.',
    ]);
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail(`DATABASE_URL is not a valid connection string: "${url}"`, [
      'Expected something like postgresql://user:password@localhost:5432/cv?schema=public',
    ]);
  }

  return { host: parsed.hostname || 'localhost', port: Number(parsed.port) || 5432 };
}

/** A completed TCP handshake is the only honest readiness signal: the port must accept connections. */
function probe(host, port, timeoutMs = PROBE_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const settle = (ready) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ready);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => settle(true));
    socket.once('timeout', () => settle(false));
    socket.once('error', () => settle(false));
  });
}

function dockerIsRunning() {
  // `docker info` talks to the daemon, which is exactly what `docker compose up` needs.
  const result = spawnSync('docker', ['info'], { stdio: 'ignore' });
  return !result.error && result.status === 0;
}

/** Runs a command in the project root, inheriting stdio, and propagates any non-zero exit. */
function run(command, args) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit', env: process.env });
  if (result.error) fail(`Could not run "${command}": ${result.error.message}`);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

async function waitForPostgres(host, port) {
  const seconds = Math.round(START_TIMEOUT_MS / 1000);
  const deadline = Date.now() + START_TIMEOUT_MS;
  process.stdout.write(`${TAG} Waiting for Postgres on ${host}:${port}`);

  while (Date.now() < deadline) {
    if (await probe(host, port)) {
      process.stdout.write(' ready\n');
      return;
    }
    process.stdout.write('.');
    await sleep(1000);
  }

  process.stdout.write('\n');
  fail(`Postgres did not accept connections on ${host}:${port} within ${seconds}s.`, [
    'Inspect the container: `docker compose logs db`',
    `Allow more time with DB_START_TIMEOUT_MS=${START_TIMEOUT_MS * 2} yarn dev`,
  ]);
}

/**
 * Seeds only an empty database. `prisma/seed.ts` deletes and reinserts every child collection,
 * which is right for a fresh volume and destructive for hand-made test data, so it is gated on
 * the profile table being empty rather than run on every start.
 */
async function seedIfEmpty() {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });

  let profiles;
  try {
    profiles = await prisma.profile.count();
  } catch (error) {
    fail(`Could not read the database after migrating: ${error.message}`, [
      'Re-running `yarn db:generate` often fixes a stale or missing Prisma client.',
    ]);
  } finally {
    await prisma.$disconnect();
  }

  if (profiles > 0) {
    log(`Database already holds ${profiles} profile(s); skipping seed.`);
    return;
  }

  log('Database is empty; seeding the CV data.');
  run(process.execPath, [TS_NODE_CLI, '--transpile-only', path.join('prisma', 'seed.ts')]);
}

async function main() {
  loadDotEnv(path.join(ROOT, '.env'));
  const { host, port } = databaseTarget();

  if (await probe(host, port)) {
    log(`Postgres already reachable at ${host}:${port}.`);
  } else if (!LOCAL_HOSTS.has(host)) {
    fail(`Cannot reach the database at ${host}:${port}.`, [
      'That host is not managed by docker compose, so start it yourself or fix DATABASE_URL.',
    ]);
  } else if (!dockerIsRunning()) {
    fail('Docker is not reachable, so the Postgres container cannot be started.', [
      'Start Docker Desktop (or the Docker daemon) and run `yarn dev` again.',
      'Or start a Postgres yourself and point DATABASE_URL at it.',
    ]);
  } else {
    log(`Postgres is down; starting the "db" service from docker-compose.yml.`);
    run('docker', ['compose', 'up', '-d', 'db']);
    await waitForPostgres(host, port);
  }

  log('Applying database migrations.');
  run(process.execPath, [PRISMA_CLI, 'migrate', 'deploy']);

  await seedIfEmpty();
  log('Database is ready.');
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
