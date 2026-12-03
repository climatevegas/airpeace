#!/usr/bin/env bash
set -euo pipefail

ROOT=/home/famous/airpeace1
CF=/home/famous/.local/bin/cloudflared

# API
if ! curl -sS -m 2 http://127.0.0.1:5000/api/health >/dev/null 2>&1; then
  echo "Starting API..."
  cd "$ROOT/server"
  nohup node server.js >/tmp/opencode/airpeace-api.log 2>&1 &
  echo $! > /tmp/opencode/airpeace-api.pid
  sleep 2
fi

# nginx reverse proxy (8080)
if ! curl -sS -m 2 http://127.0.0.1:8080/ >/dev/null 2>&1; then
  echo "Starting nginx..."
  nginx -c /tmp/opencode/nginx/nginx.conf -p /tmp/opencode/nginx
  sleep 1
fi

# Cloudflare quick tunnel
if ! pgrep -f 'cloudflared tunnel --url http://localhost:8080' >/dev/null 2>&1; then
  echo "Starting Cloudflare tunnel..."
  nohup "$CF" tunnel --url http://localhost:8080 >/tmp/opencode/cloudflared.log 2>&1 &
  echo $! > /tmp/opencode/cloudflared.pid
  sleep 8
fi

URL=$(grep -oE 'https://[a-zA-Z0-9.-]+\.trycloudflare\.com' /tmp/opencode/cloudflared.log | head -1)
echo "Public URL: $URL"
echo "API health: $(curl -sS -m 5 "$URL/api/health" 2>/dev/null)"
