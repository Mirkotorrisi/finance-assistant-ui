# Install dependencies only when needed
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat python3 make g++
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

# Build the standalone server
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# The browser talks only to this server: `/api/*` and `/gateway/*` are proxied to the other services at runtime
# (API_INTERNAL_URL / GATEWAY_INTERNAL_URL, see next.config.mjs), so nothing has to be baked into the bundle.
# The two NEXT_PUBLIC_* ARGs stay as optional overrides (a static export, or services reached directly from the
# browser); leave them empty for the proxied setup.
ARG NEXT_PUBLIC_API_BASE_URL=
ARG NEXT_PUBLIC_LLM_API_BASE_URL=
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_LLM_API_BASE_URL=$NEXT_PUBLIC_LLM_API_BASE_URL

ENV NEXT_TELEMETRY_DISABLED=1
# (output is always standalone, see next.config.mjs)

RUN npm run build

# Production image
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

# Runtime configuration (set by compose / the PaaS):
#   PORT                  the port to listen on (default 3000)
#   HOSTNAME              must be 0.0.0.0 in a container, or the standalone server binds to localhost only
#   API_INTERNAL_URL      where this server reaches finance-assistant-api   (e.g. http://api:8080)
#   GATEWAY_INTERNAL_URL  where this server reaches the agent gateway       (e.g. http://agent:8000)
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV API_INTERNAL_URL=http://api:8080
ENV GATEWAY_INTERNAL_URL=http://agent:8000

# server.js is created by next build from the standalone output
CMD ["node", "server.js"]
