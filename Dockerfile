FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.6.0 --activate

# Install workspace dependencies from the monorepo root.
COPY package.json pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
RUN pnpm install --no-frozen-lockfile

# Build the Next.js website and web app.
COPY . .
RUN pnpm --filter @movieee/web build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "start:web"]
