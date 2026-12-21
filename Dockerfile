# syntax=docker/dockerfile:1
# BWG-Learning: multi-stage image.
#   runner → the production web server (Next.js standalone, ~small, non-root)
#   tools  → full toolchain for one-off jobs: migrations, seed, AI summaries, eval
# Build:  docker compose -f compose.prod.yaml build
# No secrets are baked in: everything comes from the environment at runtime.

ARG NODE_VERSION=22-alpine

# ── deps: install exactly what the lockfile says ─────────────────────────────
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ── build: compile the app ───────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# src/server/env.ts validates the environment when modules load. The build only
# prerenders static shells (no DB/Redis access), so placeholders are enough.
# Real values are injected at runtime by compose.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build \
    REDIS_URL=redis://localhost:6379 \
    BETTER_AUTH_SECRET=build-time-placeholder-not-used-at-runtime-000000 \
    BETTER_AUTH_URL=http://localhost:3000 \
    npm run build
# public/ may be empty (git does not track empty dirs); make sure it exists.
RUN mkdir -p public

# ── tools: one-off jobs (migrate, seed, summaries, eval) ─────────────────────
FROM build AS tools
ENV NODE_ENV=production
CMD ["npx", "tsx", "scripts/migrate.ts"]

# ── runner: production server ────────────────────────────────────────────────
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
