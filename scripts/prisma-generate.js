/**
 * Regenerates the Prisma client with a known-good engine download mirror.
 *
 * Background: some machines set `PRISMA_BINARIES_MIRROR` (a deprecated env var)
 * to a legacy S3 bucket (`prisma-builds.s3-eu-west-1.amazonaws.com`) that is no
 * longer reachable (HTTP 403). Because `@prisma/fetch-engine` checks that var
 * before `PRISMA_ENGINES_MIRROR`, generation fails and Prisma falls back to a
 * stub client with no models/enums exported (e.g. `LinkKind`), breaking the build.
 *
 * This script clears the stale var and pins the mirror to the official HTTPS
 * endpoint before delegating to `prisma generate`.
 */
'use strict';

const { spawnSync } = require('child_process');
const path = require('path');

// Clear the deprecated/broken mirror so it cannot shadow the good one.
delete process.env.PRISMA_BINARIES_MIRROR;
// Pin the working HTTPS mirror explicitly.
process.env.PRISMA_ENGINES_MIRROR = 'https://binaries.prisma.sh';

// Invoke the Prisma CLI's JS entry directly (avoids the platform-specific
// `.bin/prisma` shell wrapper, which `spawnSync` cannot launch on Windows).
const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');

const result = spawnSync(process.execPath, [prismaCli, 'generate'], {
  stdio: 'inherit',
  env: process.env,
});

process.exit(result.status == null ? 1 : result.status);
