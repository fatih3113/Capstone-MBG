#!/usr/bin/env bash
set -e

mkdir -p /app/backend/uploads /app/backend/logs /app/backend-dashboard/uploads

exec /usr/bin/supervisord -c /etc/supervisor/conf.d/supervisord.conf
