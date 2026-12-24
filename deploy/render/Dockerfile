# =============================================================================
# Lightweight Dockerfile untuk Render.com (Free Web Service, 512 MB RAM)
# Menggabungkan:
#   - frontend-dashboard (Nginx static SPA di /)
#   - backend (Express Mobile API di /api/v1/)
#   - backend-dashboard (NestJS Dashboard API di /dashboard-api/v1/)
#
# Catatan:
#   - Database PostgreSQL menggunakan Neon (DATABASE_URL)
#   - ML Service berjalan terpisah di Hugging Face Gradio Space (ML_SERVICE_URL)
# =============================================================================

# ── Stage 1: Build Frontend Dashboard ────────────────────────────────────────
FROM node:22-slim AS fe-builder
WORKDIR /app
COPY frontend-dashboard/package*.json ./
RUN npm ci
COPY frontend-dashboard/ ./
ARG VITE_API_URL=/dashboard-api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ── Stage 2: Build Backend Mobile (Express) ──────────────────────────────────
FROM node:22-slim AS be-builder
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npx prisma generate && npm run build && npm prune --omit=dev

# ── Stage 3: Build Backend Dashboard (NestJS) ────────────────────────────────
FROM node:22-slim AS bedash-builder
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend-dashboard/package*.json ./
RUN npm ci
COPY backend-dashboard/ ./
RUN npx prisma generate && npm run build && npm prune --omit=dev

# ── Stage 4: Final Runtime (Node.js + Nginx + Supervisor) ────────────────────
FROM node:22-slim

RUN apt-get update -y && apt-get install -y --no-install-recommends \
    nginx \
    supervisor \
    openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY --from=be-builder /app/package.json ./
COPY --from=be-builder /app/dist ./dist
COPY --from=be-builder /app/prisma ./prisma
COPY --from=be-builder /app/node_modules ./node_modules

WORKDIR /app/backend-dashboard
COPY --from=bedash-builder /app/package.json ./
COPY --from=bedash-builder /app/dist ./dist
COPY --from=bedash-builder /app/prisma ./prisma
COPY --from=bedash-builder /app/node_modules ./node_modules

COPY --from=fe-builder /app/dist /var/www/dashboard

COPY deploy/render/nginx.conf.template /etc/nginx/sites-available/default.template
COPY deploy/render/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY deploy/render/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh && rm -f /etc/nginx/sites-enabled/default

EXPOSE 10000
CMD ["/app/entrypoint.sh"]
