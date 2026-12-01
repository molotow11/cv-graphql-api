# Digital business card — GraphQL API

Backend for my CV: a NestJS + Prisma + PostgreSQL service that exposes one profile, its links,
skills, work history (with achievements) and projects through GraphQL, with Apollo Sandbox as the
UI. One `docker compose up --build` starts everything; the database is migrated and seeded on
start, so there is no manual setup step.

**Stack:** TypeScript · Node.js 22 · NestJS 11 · GraphQL (Apollo, code-first) · Prisma 6 ·
PostgreSQL 16 · Yarn 1 · Docker.

---

## Quick start

Prerequisites: Docker with Compose v2. Nothing else — no local Node, no local Postgres.

```bash
docker compose up --build
```

Then open **<http://localhost:3000/graphql>** for Apollo Sandbox — the page and the schema load
without credentials, but running a query or mutation needs `x-api-key` (set it once under
Sandbox's *Connection settings → Shared headers*). `GET /health` returns `{"status":"ok"}` once the
database is reachable.

What happens on start, in order:

1. `db` starts and passes its `pg_isready` healthcheck.
2. `app` runs `prisma migrate deploy` against the committed migrations.
3. `app` runs the compiled seed script (`node dist/prisma/seed.js`).
4. `app` starts listening. The Docker healthcheck polls `/health`.

Ports can be changed without editing files: `APP_PORT=8080 DB_PORT=5433 docker compose up`.
To wipe the database and start from an empty volume: `docker compose down -v`.

Running outside Docker (tests, development) needs Node 22 and Yarn 1.22 (`corepack enable`):

```bash
yarn install --frozen-lockfile
cp .env.example .env
yarn dev
```

`yarn dev` runs `scripts/ensure-db.js` first, so there is no separate database step: it probes the
host in `DATABASE_URL`, starts the `db` service with `docker compose up -d db` (and waits for
Postgres to actually accept connections) when nothing is listening, applies pending migrations with
`prisma migrate deploy`, and seeds the CV data only if the profile table is empty. A database that
already answers — local or remote — is left alone. Failures stop `yarn dev` with an actionable
message instead of booting an API that cannot query anything.

Requires Docker Desktop running; `DB_START_TIMEOUT_MS` (default `90000`) caps how long it waits for
Postgres to come up. `yarn db:seed` re-applies `prisma/seed-data/cv.ts` on demand.

### Example queries

The query from the assignment:

```graphql
query {
  profile {
    name
    description
    skills {
      name
    }
    experience {
      company
      position
    }
    projects {
      name
    }
  }
}
```

Everything the card exposes, including computed and filtered fields:

```graphql
query {
  profile {
    name
    headline
    description
    location
    email
    links {
      kind # GITHUB | LINKEDIN | EMAIL | WEBSITE | OTHER
      label
      url
    }
    skills(category: DATABASE) {
      name
      category
      years
    }
    experience {
      company
      position
      startDate
      endDate
      isCurrent
      period # "Nov 2020 – Present"
      duration # "8 years 2 months"
      durationMonths
      achievements {
        text
      }
    }
    projects {
      name
      url # null for private client work
    }
  }
}
```

`profile(slug: "…")` selects a specific card; without an argument it falls back to
`DEFAULT_PROFILE_SLUG`. The model is multi-profile-ready even though it currently holds one.

Every list field also accepts pagination arguments — omit them to get the full list (the query
above is unchanged), or slice it:

```graphql
query {
  profile {
    skills(first: 5) { name }
    experience(first: 1) {
      company
      achievements(last: 2) { text }
    }
    projects(first: 3, offset: 1) { name }
    links(last: 2) { label }
  }
}
```

`first` and `offset` walk from the start (`offset` skips, `first` limits); `last` takes the tail
and cannot be combined with the other two. Values must be non-negative integers — anything else,
or a contradictory combination, comes back as a GraphQL error instead of a silently odd list.

---

## Data model

```
Profile (aggregate root, unique slug)
├── Link        kind, label, url
├── Skill       name, category, optional years
├── Experience  company, position, startDate, endDate (null = current)
│   └── Achievement  text
└── Project     name, optional url
```

Decisions that shape the schema:

- **One aggregate root.** Everything belongs to a `Profile` with `ON DELETE CASCADE`. The card is
  one consistent object; there is no use case for a skill or a job that exists on its own.
- **Explicit `sortOrder` on every child.** CV order is data, not an accident of insertion order.
  Every foreign key is indexed together with it (`[profileId, sortOrder]`,
  `[experienceId, sortOrder]`), which is exactly the `WHERE parentId IN (…) ORDER BY sortOrder`
  query the data loaders issue.
- **Achievements are their own table.** A `String[]` column would be simpler, but achievements are
  ordered content that clients query individually, and the separate table demonstrates two levels
  of batched nesting: profile → experience → achievements.
- **Dates are `DATE`, month precision.** A CV does not need a day. `endDate = NULL` means
  "current job" — one fact, one representation, no sentinel dates.
- **`Project.url` is nullable.** Most of my work is private client code, so the field is honest
  about not having a public link instead of pointing at a placeholder.
- **Autoincrement integer ids.** The dataset is small, single-node and internal; integers are
  compact and readable in Sandbox. Nothing outside this API depends on the id format.

---

## Architecture

```
src/
├── main.ts                  bootstrap, listens on 0.0.0.0:PORT
├── app.module.ts            config, GraphQL module, feature modules
├── config/                  environment interface + fail-fast validation
├── prisma/                  PrismaService (one pool) + global PrismaModule
├── graphql/                 request-scoped loaders + @Loaders() decorator + context type
├── common/                  pagination, grouping helper, ApiKeyGuard + @Public()
├── health/                  GET /health (liveness + DB reachability)
└── <feature>/               profile, skill, experience, project
    ├── *.model.ts           GraphQL object types (code-first)
    ├── *.resolver.ts        graph transport layer
    ├── *.service.ts         business logic
    ├── *.repository.ts      Prisma queries
    └── *.module.ts          Nest wiring
```

Each layer has one job, and dependencies point one way:

| Layer | Responsibility | Must not |
| --- | --- | --- |
| Resolver | Map GraphQL fields to services/loaders, read arguments, return models | contain Prisma queries or business rules |
| Service | Group, filter, format, decide; throw domain-level errors | know about GraphQL types or HTTP |
| Repository | Translate a method call into one Prisma query | contain business rules |

The feature modules (`ProfileModule`, `SkillModule`, …) are the unit of change: adding a field to
skills touches one folder, not a controller stack. `PrismaModule` is global because there is
exactly one connection pool; the convention is that only repositories inject `PrismaService`.

### Nested data and query count (the interesting part)

GraphQL asks for relations per parent, which is the classic N+1 trap. Resolvers do not call Prisma
for relations: each relation is served by a **DataLoader created per request** in the GraphQL
context (`src/graphql/loaders.factory.ts`). All `.load(id)` calls made in one execution tick are
coalesced into a single `WHERE parentId IN (…)` query, and the loader cache means a relation asked
for twice in one request is fetched once.

Consequences:

- SQL statements per request depend on the **shape** of the query, not the number of rows:
  a query asking for all relations costs `1 + 5` statements (profile, links, skills, experience,
  achievements, projects), regardless of how many skills, jobs and projects are seeded.
- A field that is not selected costs nothing — the loaders are lazy. `{ profile { name } }` is one
  query.
- `skills(category:)` filters after the batched load, so `skills` and `skills(category: X)` in the
  same request still share one SQL query. Pagination (`first` / `last` / `offset`) is applied the
  same way: the relation is loaded once in full, then sliced in memory. That is the right trade-off
  for CV-sized lists — no extra SQL, and two aliases of the same relation still share the loader
  cache. A large collection would move the limit into the `ORDER BY … LIMIT` of the repository
  query instead.
- Fresh loaders per request mean no stale rows and no cross-request cache leakage.

The trade-off: plain nested `include` in one Prisma query would be less code for a single root
object. It couples the SQL to one entry point and over-fetches every relation the client did not
select. The loader approach keeps field resolution independent, stays flat as more root fields and
profiles appear, and is what the e2e suite pins down: two profile aliases in one request execute
at most 7 statements.

### Schema

The schema is **code-first**: the TypeScript model classes are the source of truth and Nest derives
the SDL. Outside production the generated schema is written to `schema.gql`, so schema changes are
reviewable in a diff; in production it stays in memory. Introspection and Apollo Sandbox stay on in
every environment so the API remains explorable; the operations that read or write data themselves
require a key — see [Authentication](#authentication).

### Configuration

`ConfigModule` validates the environment at boot and refuses to start on a bad value
(`src/config/env.validation.ts`) — a broken `DATABASE_URL` fails in the log, not on the first
request.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | — (required) | PostgreSQL connection string |
| `PORT` | `3000` | HTTP port inside the container |
| `NODE_ENV` | `development` | `development` writes `schema.gql`; `production` keeps the schema in memory |
| `DEFAULT_PROFILE_SLUG` | `andrey-miasoedov` | profile returned by `profile` without arguments |
| `PRISMA_LOG_QUERIES` | `false` | log every SQL statement — set it to `true` to watch DataLoader batching |
| `ACCESS_KEY` | — (empty) | sent as the `x-api-key` header; empty rejects every data operation |

Compose sets `DATABASE_URL` itself; `.env.example` is for running outside Docker.

### Authentication

`ApiKeyGuard` is registered globally as `APP_GUARD` in `app.module.ts`, so all resolver fields and
all controller routes are covered without per-resolver wiring. The split is deliberate — browsing is
free, reading data is not:

| Request | Needs `x-api-key` |
| --- | --- |
| `GET /graphql` — the Apollo Sandbox page itself | no |
| introspection (`__schema`, `__type`) — what the explorer renders the schema from | no |
| `GET /health` — marked `@Public()`, polled by Docker and platforms | no |
| any query or mutation that touches data | **yes** |

Header example, and how to make it stick in Sandbox (**Connection settings → Shared headers**):

```bash
curl -s localhost:3000/graphql -H 'content-type: application/json' -H "x-api-key: $ACCESS_KEY" \
  -d '{"query":"{ profile { name } }"}'
```

`ACCESS_KEY` is compared with `timingSafeEqual`, fails closed when unset, and a rejected call comes
back as a GraphQL error with `extensions.code: UNAUTHENTICATED` (HTTP stays 200 — Apollo reports
failures inside the body).

---

## Seeding

The CV content lives in **`prisma/seed-data/cv.ts`** — one typed file, checked by the compiler
against the Prisma types. Editing the card is editing that file.

`prisma/seed.ts` converges the database to that file in a **single transaction**:

1. upsert the profile by its natural key (`slug`) — the id stays stable across runs;
2. delete and re-insert its child collections, with array order written into `sortOrder`.

This is deliberately not "insert only if the database is empty": removing, reordering or editing an
entry in the seed file reaches an existing database on the next start. Re-running it any number of
times leaves exactly the same result, and a failure rolls back instead of leaving a half-seeded
card. It runs on every container start (`docker-entrypoint.sh`), so a fresh clone and a redeploy
follow the same path.

To change the data locally: edit `cv.ts`, then `yarn db:seed` (needs `DATABASE_URL` and a
running database), or rebuild the container: `docker compose up --build app`.

---

## Tests and checks

```bash
yarn test            # unit tests, no database
yarn test:e2e        # e2e against real PostgreSQL
yarn typecheck
yarn lint
```

- **Unit** (`*.spec.ts` next to the code): loader key grouping (empty buckets for missing keys),
  inclusive month/duration formatting, seed month parsing, environment validation.
- **E2E** (`test/app.e2e-spec.ts`): applies migrations, runs the real seed, boots the app and drives
  it over HTTP with Supertest. It asserts the full card matches the seed data, category filtering,
  pagination (`first` / `last` / `offset`, including composition with the category filter and the
  error on contradictory arguments), that the schema introspection really exposes those arguments,
  the not-found error, `/health`, and — by counting Prisma `query` events — that a request touching
  every relation stays within 7 SQL statements (a broken loader would show up immediately as N+1).
  It needs a database: `docker compose up -d db` first (it defaults to the compose credentials).

CI would be: `yarn install --frozen-lockfile && yarn lint && yarn typecheck && yarn test`, then e2e
with a Postgres service container.

---

## Docker

The image is multi-stage (`Dockerfile`): dependencies are cached separately from the source,
the build stage compiles the app **and** the seed, then reinstalls production dependencies only.
The runtime stage runs as the unprivileged `node` user, includes only `dist`, `prisma` and
production dependencies, and gets a `HEALTHCHECK` on `/health`. The entrypoint applies migrations
and seeds before exec'ing the server with `set -e`, so a failed migration stops the container
instead of serving an API over a half-prepared database. Both steps are idempotent, which makes
restarts and platform redeploys safe.

To deploy on Render/Railway/Fly: point the service at this Dockerfile, set `DATABASE_URL` (and
optionally `PORT`), and expose the port. Startup does the rest.

### Vercel

A Vercel deployment has no entrypoint, so nothing migrates or seeds on start — those two steps move
into the build via `vercel-build` in `package.json`:

```bash
node scripts/prisma-generate.js && yarn build && node scripts/vercel-db.js
```

`scripts/vercel-db.js` runs `prisma migrate deploy` and then the compiled `dist/prisma/seed.js` (the
same file `docker-entrypoint.sh` runs), stopping the build if either fails. Because the seed
converges instead of appending, every deploy leaves the database exactly at
`prisma/seed-data/cv.ts`, so pushing a CV edit ships the rows together with the code that expects
them.

Two things worth knowing:

- **Only production deployments touch the database.** Preview deployments share `DATABASE_URL` with
  production by default, so a pull request would otherwise migrate and reseed the live card. The
  script skips every environment where `VERCEL_ENV` is not `production`; `FORCE_DB_DEPLOY=true`
  overrides that.
- **A custom Build Command set in the dashboard wins over `vercel-build`, and it runs without
  `node_modules/.bin` on `PATH`.** That is why `prisma migrate deploy && nest build && …` fails there
  with `sh: prisma: command not found` / exit 127 — the packages are installed, the shim is simply
  not on `PATH`. Either clear the override so `vercel-build` is used, or paste that same chain, which
  only invokes CLIs through their JS entry and `yarn`.

Environment: `DATABASE_URL` is required — use the pooled connection string when the provider offers
one (Neon: `?pgbouncer=true&connection_limit=1`). Set `DIRECT_URL` to the unpooled string and the
script uses it for migrations, because DDL cannot pass through a transaction-mode pooler.
`ACCESS_KEY` and `DEFAULT_PROFILE_SLUG` behave as everywhere else.

To reseed without a redeploy, run the same steps from your machine against the hosted database:

```bash
DATABASE_URL="postgresql://…" yarn db:migrate
DATABASE_URL="postgresql://…" yarn db:seed
```

The GraphQL endpoint itself must be exposed as a Function: this repo has no `api/` handler yet, so a
Vercel build compiles the app but routes nothing to it. Exporting the Nest app from `api/index.ts`
and rewriting `/graphql` and `/health` to it is all that is missing.

---

## Deliberately out of scope

- **Authentication / rate limiting** — the card is public and read-only.
- **Cursor-based Relay connections** — lists are offset-paginated (`first` / `last` / `offset`)
  rather than exposed as `edges` / `pageInfo` connections. With one CV the extra envelope and
  cursor bookkeeping buy nothing; the plain list keeps the assignment's query shape intact.
- **Caching layer** — one query per relation per request is already the intended cost; a cache
  would add staleness to a dataset that changes on deploy.
- **S3 storage** (part of the broader job stack) — there is no binary asset in this task's model;
  adding an unused bucket integration would be decoration.

If this grew into a multi-tenant product, the next steps would be per-request cost limits, persisted
queries, and splitting Profile ownership into an auth-backed account.
