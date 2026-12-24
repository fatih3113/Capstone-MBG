# =============================================================================
# Single-Container Dockerfile untuk Hugging Face Spaces (Port 7860)
# Menggabungkan:
#   - frontend-dashboard (Nginx static SPA di /)
#   - backend (Express Mobile API di /api/v1/)
#   - backend-dashboard (NestJS Dashboard API di /dashboard-api/v1/)
#   - ml-service (FastAPI AKG + RAG + YOLO best.pt di internal 127.0.0.1:8000)
#
# Catatan: Database PostgreSQL menggunakan layanan eksternal (Neon / Supabase)
# melalui variabel environment DATABASE_URL di Hugging Face Space Secrets.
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

# ── Stage 4: Final Runtime (Python + Node.js + Nginx + Supervisor) ───────────
FROM python:3.11-slim

RUN apt-get update -y && apt-get install -y --no-install-recommends \
    nginx \
    supervisor \
    openssl \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Salin runtime Node.js 22 dari stage builder
COPY --from=be-builder /usr/local/bin/node /usr/local/bin/node

# Install dependensi Python ML Service (termasuk ultralytics & pillow)
WORKDIR /app/ml-service
COPY ml-service/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY ml-service/ ./

# Salin Backend Mobile
WORKDIR /app/backend
COPY --from=be-builder /app/package.json ./
COPY --from=be-builder /app/dist ./dist
COPY --from=be-builder /app/prisma ./prisma
COPY --from=be-builder /app/node_modules ./node_modules

# Salin Backend Dashboard
WORKDIR /app/backend-dashboard
COPY --from=bedash-builder /app/package.json ./
COPY --from=bedash-builder /app/dist ./dist
COPY --from=bedash-builder /app/prisma ./prisma
COPY --from=bedash-builder /app/node_modules ./node_modules

# Salin hasil build Frontend Dashboard ke Nginx root
COPY --from=fe-builder /app/dist /var/www/dashboard

# Konfigurasi Nginx, Supervisor, dan Entrypoint
COPY deploy/hf/nginx.conf /etc/nginx/sites-available/default
COPY deploy/hf/supervisord.conf /etc/supervisor/conf.d/supervisord.conf
COPY deploy/hf/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh && rm -f /etc/nginx/sites-enabled/default && ln -s /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default

ENV MPLCONFIGDIR=/tmp/matplotlib \
    YOLO_CONFIG_DIR=/tmp/ultralytics \
    HF_HOME=/tmp/hf

EXPOSE 7860
CMD ["/app/entrypoint.sh"]
