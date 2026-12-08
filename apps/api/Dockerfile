# Multi-Stage Production Dockerfile for apps/api
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV SERVICE_ROLE=api

# curl is used by docker-compose healthchecks
RUN apk add --no-cache curl \
  && addgroup -S appgroup \
  && adduser -S appuser -G appgroup

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder --chown=appuser:appgroup /app/dist ./dist
# Keep SQL sources available for tooling/debug (runtime primarily uses dist/database/migrations)
COPY --from=builder --chown=appuser:appgroup /app/src/database/migrations ./src/database/migrations
COPY --from=builder --chown=appuser:appgroup /app/src/database/seeders/bd-postal-registry.sql ./src/database/seeders/bd-postal-registry.sql

USER appuser
EXPOSE 5000
CMD ["node", "dist/server.js"]

