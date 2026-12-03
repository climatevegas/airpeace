#!/bin/bash
# =====================================================================
#  AIRPEACE1 — start BOTH parts with ONE command
#  Usage:  ./start.sh        (then open http://localhost:3000)
# =====================================================================
set -e
cd "$(dirname "$0")"

echo "🚀 Starting Airpeace API  (port 5000)…"
(cd server && setsid nohup node server.js > /tmp/airpeace-api.log 2>&1 < /dev/null &)

echo "🚀 Starting Airpeace web  (port 3000)…"
(cd client && setsid nohup npm start > /tmp/airpeace-client.log 2>&1 < /dev/null &)

sleep 6
echo ""
echo "✅ Both started. Open  http://localhost:3000  in your browser."
echo "   Logs: /tmp/airpeace-api.log and /tmp/airpeace-client.log"
echo "   Stop everything: pkill -f 'airpeace1'"
