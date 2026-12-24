#!/usr/bin/env bash
set -e

PORT_VALUE="${PORT:-10000}"
sed "s/__PORT__/${PORT_VALUE}/g" /etc/nginx/sites-available/default.template > /etc/nginx/sites-enabled/default

mkdir -p /app/backend/uploads /app/backend/logs /app/backend-dashboard/uploads

exec /usr/bin/supervisord -c /etc/supervisor/conf.d/supervisord.conf
