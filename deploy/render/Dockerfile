# =============================================================================
# Lightweight 2-Stage Dockerfile untuk SnapDeploy / Render (Free, 512 MB RAM)
# Menggabungkan:
#   - frontend-dashboard (Nginx static SPA di /)
#   - backend (Express Mobile API di /api/v1/)
#   - backend-dashboard (NestJS Dashboard API di /dashboard-api/v1/)
#
# Catatan:
#   - Database PostgreSQL menggunakan Neon (DATABASE_URL)
#   - ML Service berjalan terpisah di Hugging Face Gradio Space (ML_SERVICE_URL)
# =============================================================================

# ── Stage 1: Build Frontend Dashboard + Backend Mobile + Backend Dashboard ───
FROM node:22-slim AS builder
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# 1) Frontend Dashboard
WORKDIR /build/frontend-dashboard
COPY frontend-dashboard/package*.json ./
RUN npm ci
COPY frontend-dashboard/ ./
ARG VITE_API_URL=/dashboard-api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# 2) Backend Mobile (Express)
WORKDIR /build/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npx prisma generate && npm run build && npm prune --omit=dev

# 3) Backend Dashboard (NestJS)
WORKDIR /build/backend-dashboard
COPY backend-dashboard/package*.json ./
RUN npm ci
COPY backend-dashboard/ ./
RUN npx prisma generate && npm run build && npm prune --omit=dev

# ── Stage 2: Final Runtime (Node.js + Nginx + Supervisor) ────────────────────
FROM node:22-slim

RUN apt-get update -y && apt-get install -y --no-install-recommends \
    nginx \
    supervisor \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY --from=builder /build/backend/package.json ./
COPY --from=builder /build/backend/dist ./dist
COPY --from=builder /build/backend/prisma ./prisma
COPY --from=builder /build/backend/node_modules ./node_modules

WORKDIR /app/backend-dashboard
COPY --from=builder /build/backend-dashboard/package.json ./
COPY --from=builder /build/backend-dashboard/dist ./dist
COPY --from=builder /build/backend-dashboard/prisma ./prisma
COPY --from=builder /build/backend-dashboard/node_modules ./node_modules

COPY --from=builder /build/frontend-dashboard/dist /var/www/dashboard

COPY deploy/render/nginx.conf.template /etc/nginx/sites-available/default.template
COPY deploy/render/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY deploy/render/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh && rm -f /etc/nginx/sites-enabled/default

EXPOSE 10000
CMD ["/app/entrypoint.sh"]
