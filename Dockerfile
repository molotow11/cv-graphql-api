# syntax=docker/dockerfile:1

# ---- base: shared OS layer (Prisma's engines need OpenSSL on Alpine) ----
FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# ---- deps: cached until package.json / yarn.lock changes ----
FROM base AS deps
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --non-interactive --network-timeout 600000

# ---- build: compile app + seed, then drop dev dependencies ----
FROM deps AS build
COPY . .
RUN yarn prisma generate \
 && yarn build \
 && yarn install --production=true --frozen-lockfile --non-interactive \
 && yarn prisma generate

# ---- runtime: only what is needed to migrate, seed and serve ----
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3000
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --chown=node:node docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" || exit 1
ENTRYPOINT ["./docker-entrypoint.sh"]
