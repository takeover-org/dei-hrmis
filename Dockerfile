# DEI Staff Portal: server image. Built on DEI's own server by `docker compose up -d --build` (see docs/DEPLOY.md).
FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

# dependencies (also generates the database client)
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml prisma.config.ts ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile

# the production build
FROM deps AS build
COPY . .
RUN pnpm build

# "tools": database migrations, first-time set-up and the administrator's scripts
FROM build AS tools
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm db:setup"]

# "app": only what the running portal needs, as a non-root user
FROM node:24-bookworm-slim AS app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1 FILE_STORAGE_DIR=/app/storage
WORKDIR /app
RUN groupadd --system app && useradd --system --gid app app && mkdir -p /app/storage && chown app:app /app/storage
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
