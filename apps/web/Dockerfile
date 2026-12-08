# Multi-Stage Production Dockerfile for apps/web
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .

# Browser calls same-origin /api/v1 (Next rewrite proxies server-side).
# NEXT_PUBLIC_BACKEND_URL is server-side runtime config for rewrites in standalone server,
# but we set a safe default at build for local parity.
ARG NEXT_PUBLIC_BACKEND_URL=http://127.0.0.1:5000/api/v1
ENV NEXT_PUBLIC_BACKEND_URL=${NEXT_PUBLIC_BACKEND_URL}

RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# curl is used by docker-compose healthchecks
RUN apk add --no-cache curl \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Next.js standalone output includes the minimal server and traced node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
